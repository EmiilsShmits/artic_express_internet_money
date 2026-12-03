// Fixed local actions on sanitized, offline copies of a business page.
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { chromium } = require('playwright-core');

const socket = '/tmp/simplefix-site.sock';
const controls = 'a[data-sfx-href], details > summary, button, input, select, textarea, [role=button]';
const defaultViewport = { width: 900, height: 620 };
const sessions = new Map();

async function observe(page) {
  return page.evaluate(selector => {
    function exposed(element, rect) {
      const left = Math.max(0, rect.left);
      const right = Math.min(innerWidth, rect.right);
      const top = Math.max(0, rect.top);
      const bottom = Math.min(innerHeight, rect.bottom);
      if (right <= left || bottom <= top) return null;
      const x = (left + right) / 2;
      const y = (top + bottom) / 2;
      const hit = document.elementFromPoint(x, y);
      return hit && element.contains(hit) ? { x, y } : null;
    }
    const parts = [];
    let length = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode() && length < 6500) {
      const node = walker.currentNode;
      const element = node.parentElement;
      const value = node.textContent.trim();
      if (!value || !element || element.closest('script,style,noscript,template') ||
          !element.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})) continue;
      const range = document.createRange();
      // Individual words prevent a long paragraph from exposing later lines outside the viewport.
      for (const word of node.textContent.matchAll(/\S+/gu)) {
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        const rect = range.getBoundingClientRect();
        if (rect.top >= innerHeight) break;
        if (exposed(element, rect)) {
          parts.push(word[0]);
          length += word[0].length + 1;
          if (length >= 6500) break;
        }
      }
    }
    const choices = [];
    for (const [index, element] of [...document.querySelectorAll(selector)].entries()) {
      if (!element.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})) continue;
      const label = (element.innerText || element.getAttribute('aria-label') ||
        element.querySelector('img')?.alt || element.getAttribute('placeholder') || element.getAttribute('title') || '').trim().slice(0, 180);
      if (!label) continue;
      const point = [...element.getClientRects()].map(rect => exposed(element, rect)).find(Boolean);
      if (point) {
        const rect = element.getBoundingClientRect();
        // Spatial evidence is measured on the rendered viewport, including responsive layouts.
        const position = {
          x_percent:Math.round(100 * point.x / innerWidth), y_percent:Math.round(100 * point.y / innerHeight),
          width_px:Math.round(rect.width), height_px:Math.round(rect.height)
        };
        choices.push({ action:'item_' + index, label, point, position });
      }
      if (choices.length === 60) break;
    }
    const scroller = document.scrollingElement;
    return {
      visible: parts.join(' '),
      choices,
      canScroll: scroller.scrollTop + innerHeight < scroller.scrollHeight - 2
    };
  }, controls);
}

async function frame(page) {
  const view = await observe(page);
  // Boat command output is bounded. Preserve a legible screenshot and reserve room for observations.
  let image;
  for (const quality of [45, 28, 12]) {
    image = await page.screenshot({type:'jpeg', quality, timeout:9000});
    if (image.length < 33000) break;
  }
  return {...view, screenshot:'data:image/jpeg;base64,' + image.toString('base64')};
}

function pageKey(value) {
  if (!value) return null;
  const url = new URL(value);
  url.hash = '';
  return url.href;
}

async function display(session, entry) {
  const html = fs.readFileSync(path.join(session.directory, entry.file), 'utf8');
  await session.page.setContent(html, {waitUntil:'domcontentloaded',timeout:12000});
  session.current = entry;
  await session.page.evaluate(() => window.scrollTo({top:0, behavior:'instant'}));
}

async function currentFrame(session) {
  return {...await frame(session.page), canBack:session.history.length > 0};
}

async function followFragment(page, hash) {
  if (!hash) return false;
  return page.evaluate(hash => {
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return false; }
    const element = document.getElementById(id);
    if (!element) return false;
    element.scrollIntoView({behavior:'instant', block:'start'});
    return true;
  }, hash);
}

async function step(browser, input, directory = '/tmp') {
  const {id, action} = input;
  if (!/^[0-9a-f]{32}$/.test(id)) throw Error('Invalid visit id');
  let session = sessions.get(id);
  if (action === 'view') {
    if (session || !['a','b'].includes(input.variant)) throw Error('Invalid initial state');
    const viewport = input.viewport || defaultViewport;
    if (!Number.isInteger(viewport.width) || viewport.width < 320 || viewport.width > 1600 ||
        !Number.isInteger(viewport.height) || viewport.height < 320 || viewport.height > 1200) throw Error('Unsupported viewport');
    const deviceScaleFactor = Math.min(1, Math.sqrt(560000 / (viewport.width * viewport.height)));
    const context = await browser.newContext({
      viewport, deviceScaleFactor, offline:true, javaScriptEnabled:false, serviceWorkers:'block', acceptDownloads:false,
    });
    try {
      await context.route('**/*', route => route.abort());
      const page = await context.newPage();
      const entry = {url:input.source, file:'simplefix-site-' + input.variant + '.html'};
      const manifestPath = path.join(directory, 'simplefix-site-pages.json');
      const urls = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : [];
      const pages = new Map(urls.map((url, index) => [pageKey(url), {url, file:'simplefix-subpage-' + index + '.html'}]));
      if (entry.url) pages.set(pageKey(entry.url), entry);
      if (input.baseline) pages.set(pageKey(input.baseline), entry);
      const session = {context, page, directory, pages, history:[], entry, baseline:input.baseline};
      sessions.set(id, session);
      await display(session, entry);
      return await currentFrame(session);
    } catch (error) {
      sessions.delete(id);
      await context.close();
      throw error;
    }
  }
  if (!session) throw Error('Missing visit');
  const {page,context} = session;
  if (action === 'close') {
    sessions.delete(id);
    await context.close();
    return {closed:true};
  }
  if (action === 'scroll') {
    await page.evaluate(() => window.scrollBy({top:Math.round(innerHeight * 0.8), behavior:'instant'}));
    return currentFrame(session);
  }
  if (action === 'back') {
    const previous = session.history.pop();
    if (!previous) throw Error('No previous captured page');
    await display(session, previous);
    return currentFrame(session);
  }
  const observation = await observe(page);
  const choice = observation.choices.find(item => item.action === action);
  if (!choice) throw Error('The selected item is no longer visible');
  const locator = page.locator(controls).nth(Number(action.slice(5)));
  const destination = await locator.getAttribute('data-sfx-href');
  await page.mouse.click(choice.point.x, choice.point.y);
  const kind = await locator.evaluate(el => el.tagName.toLowerCase());
  if (!destination) {
    return {...await currentFrame(session), clicked:choice.label, unsupported:kind !== 'summary'};
  }
  const target = new URL(destination);
  let entry = session.pages.get(pageKey(destination));
  // A staged copy may link its own origin; map equivalent paths only to already captured first-party pages.
  if (!entry && session.baseline && session.entry.url && target.origin === new URL(session.entry.url).origin) {
    const equivalent = new URL(session.baseline);
    equivalent.pathname = target.pathname;
    equivalent.search = target.search;
    entry = session.pages.get(pageKey(equivalent.href));
  }
  let openedPage = false;
  if (entry && entry !== session.current) {
    session.history.push(session.current);
    await display(session, entry);
    openedPage = true;
  }
  const followedFragment = entry ? await followFragment(page, target.hash) : false;
  return {...await currentFrame(session), clicked:choice.label, destination, openedPage, followedFragment};

}

async function serve() {
  const executable = [process.env.CHROME_BIN, '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/snap/bin/chromium'].find(p => p && fs.existsSync(p));
  if (!executable) throw Error('Chromium missing');
  const browser = await chromium.launch({executablePath:executable,headless:true});
  const server = net.createServer({allowHalfOpen:true}, peer => {
    let body = '';
    peer.setEncoding('utf8');
    peer.on('data', data => { body += data; if (body.length > 12000) peer.destroy(); });
    peer.on('error', () => {});
    peer.on('end', async () => {
      try { peer.end(JSON.stringify(await step(browser, JSON.parse(body)))); }
      catch { peer.end(JSON.stringify({error:'The captured page could not complete this step.'})); }
    });
  });
  server.listen(socket, () => fs.chmodSync(socket, 0o600));
}

if (require.main === module) {
  if (process.argv[2] === 'serve') serve().catch(() => { process.exitCode = 1; });
  else {
    const peer = net.connect(socket);
    process.stdin.pipe(peer);
    peer.pipe(process.stdout);
    peer.on('error', () => { process.exitCode = 1; });
  }
}
module.exports = {observe, frame, step};
