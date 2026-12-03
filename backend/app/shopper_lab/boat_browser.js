// Runs only inside the dedicated experiment sandbox. Actions are fixed controls.
const net = require('node:net');
const fs = require('node:fs');
const { chromium } = require('playwright-core');

const socket = '/tmp/simplefix-shopper.sock';
const sessions = new Map();
const checkoutPath = /^\/test\/(?:checkout|payment)\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/?$/;
function testCheckout(url) {
  const u = new URL(url);
  return u.protocol === 'https:' && ['creem.io','www.creem.io'].includes(u.host)
    && !u.username && !u.password && checkoutPath.test(u.pathname);
}

function escapeText(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[c]);
}

function pageHtml(offer, checkout) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Offer preview</title>
    <style>*{box-sizing:border-box}body{margin:0;background:#f2efe7;color:#202820;font:16px/1.45 system-ui}
    main{max-width:720px;margin:34px auto;background:#fffdf5;border:1px solid #dddacb;padding:32px 42px;border-radius:12px}
    h1{font:38px/1.1 Georgia,serif;margin:8px 0 16px}p{margin:12px 0}strong{font-size:24px}details{padding:14px 0;border-top:1px solid #dad9cc}
    a{display:inline-block;background:#24352d;color:white;padding:12px 18px;border-radius:6px;text-decoration:none;margin:8px 0 20px}
    </style><main><h1>${escapeText(offer.headline)}</h1><p>${escapeText(offer.offer)}</p>
    <p><strong>${escapeText(offer.price)}</strong></p>
    <a href="${escapeText(checkout)}">Continue to checkout</a>
    <details><summary>Frequently asked questions</summary><p>${escapeText(offer.faq)}</p></details></main></html>`;
}

async function snapshot(page) {
  const visible = (await page.locator('body').innerText()).slice(0, 4000);
  const image = await page.screenshot({type:'jpeg', quality:55, timeout:9000});
  return {visible, screenshot: 'data:image/jpeg;base64,' + image.toString('base64')};
}

async function step(browser, input) {
  const {id, action} = input;
  if (action === 'view') {
    if (!testCheckout(input.checkout) || sessions.has(id)) throw Error('Invalid session');
    const context = await browser.newContext({viewport:{width:820,height:510}, serviceWorkers:'block'});
    const page = await context.newPage();
    sessions.set(id, {context, page, checkout:input.checkout});
    // Shopper actions can only open the supplied test checkout and read its UI.
    await page.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const readOnly = ['GET','HEAD'].includes(request.method());
      const mainNav = request.isNavigationRequest() && request.frame() === page.mainFrame();
      // The hosted test page POSTs once to initialize its view. Permit exactly
      // that checkout ID and those initialization fields; all charge endpoints stay blocked.
      let init = false;
      if (request.method() === 'POST' && ['https://www.creem.io','https://creem.io'].includes(url.origin)
          && url.pathname === '/api/payments/init' && testCheckout(page.url())) {
        const body = request.postDataJSON();
        init = body && typeof body.checkoutId === 'string'
          && new URL(input.checkout).pathname.split('/').includes(body.checkoutId)
          && Object.keys(body).every(key => ['requestId','checkoutId'].includes(key));
      }
      const permitted = init || readOnly && url.protocol === 'https:' &&
        (mainNav ? testCheckout(url.href) && url.pathname === new URL(input.checkout).pathname :
          url.hostname === 'creem.io' || url.hostname.endsWith('.creem.io'));
      await (permitted ? route.continue() : route.abort());
    });
    await page.setContent(pageHtml(input.offer, input.checkout));
    return snapshot(page);
  }
  const session = sessions.get(id);
  if (!session) throw Error('No browser session');
  const {page, context} = session;
  if (action === 'faq') {
    await page.locator('details:not([open]) > summary').click({timeout:5000});
    return snapshot(page);
  }
  try {
    if (action === 'checkout') {
      const [response] = await Promise.all([
        page.waitForNavigation({waitUntil:'domcontentloaded',timeout:20000}),
        page.getByRole('link',{name:'Continue to checkout'}).click({timeout:8000}),
      ]);
      if (!response || !response.ok() || !testCheckout(page.url())) throw Error('Checkout unavailable');
      // A 200 SPA shell or a checkout-not-found screen is not a visit to a usable checkout.
      await page.waitForFunction(() => {
        const text = document.body?.innerText || '';
        return /(?:order summary|payment method|card information|pay\b|subscribe\b|total\b)/i.test(text)
          && !/(?:checkout not found|product not found|checkout has expired|payment error|failed to initialize payment|something went wrong)/i.test(text);
      }, undefined, {timeout:12000});
    } else if (action !== 'leave') {
      throw Error('Unknown action');
    }
    return await snapshot(page);
  } finally {
    sessions.delete(id);
    await context.close();
  }
}

async function serve() {
  const executable = [process.env.CHROME_BIN, '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/snap/bin/chromium'].find(p => p && fs.existsSync(p));
  if (!executable) throw Error('Chromium missing');
  const browser = await chromium.launch({executablePath:executable, headless:true});
  const server = net.createServer({allowHalfOpen:true}, peer => {
    let body = '';
    peer.setEncoding('utf8');
    peer.on('data', data => { body += data; if (body.length > 60000) peer.destroy(); });
    peer.on('error', () => {});
    peer.on('end', async () => {
      try { peer.end(JSON.stringify(await step(browser, JSON.parse(body)))); }
      catch { peer.end(JSON.stringify({error:'Browser could not complete this step.'})); }
    });
  });
  server.listen(socket, () => fs.chmodSync(socket, 0o600));
}

function request() {
  const peer = net.connect(socket);
  process.stdin.pipe(peer);
  peer.pipe(process.stdout);
  peer.on('error', () => { process.exitCode = 1; });
}
if (process.argv[2] === 'serve') serve().catch(() => { process.exitCode = 1; });
else request();
