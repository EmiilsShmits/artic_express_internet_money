# Agents

One agent = one folder here = one card on the results screen.
You only work inside your own folder. The pipeline gives you everything else.

## What an agent can have
| Part | Where | What it is |
|---|---|---|
| Research | `research()` in `agent.ts` | Runs for every report, before payment. Returns the findings on your card |
| Help | `help` in `agent.ts` | Runs after payment, when the owner presses your button on a finding |
| Questions | `help.questions` | What you still need from the owner. Asked in one form before `help.run` starts |
| Knowledge | `knowledge.md` | Your domain knowledge in plain language. You get it as `tools.knowledge` |
| Skills | `skills/<name>.md` | Instructions for one task. You read one with `tools.skill("<name>")` |
| Provider | `help.provider` | A connection to a service, e.g. `"lovable"`. You get it as `provider` in `help.run` |

Research and help are both optional: an agent can do one or both.

## Add an agent
1. Copy `_template/` to `<your-id>/` (lowercase letters, numbers, dashes).
2. Set `ID` (same as the folder name) and `title` in `agent.ts`.
3. Fill in `research`, `help`, `knowledge.md`, `skills/`. Delete what you don't need.
4. Add one import and one list entry in `index.ts`. The list order is the card order.
5. Run `npm run dev`, enter any website. Check `/api/health`: it lists your agent and any problems with it.
   Card or help button missing? Look for `[agent <your-id>]` in the server log. The template needs a model key in `.env`.
6. Before pushing, run `npm run check`. The deploy build stops on any type error, for everyone.

## What you get (`tools`)
| Tool | Does |
|---|---|
| `tools.search(query)` | Web search (Keenable). Describe the page you want, not keywords |
| `tools.fetch(url)` | A web page as clean text (Keenable) |
| `tools.llm(prompt)` | One model call, text back |
| `tools.llmJson(prompt, schema)` | One model call, data back in your zod shape. Checked and retried once |
| `tools.hasModel` | `false` when no model key is set |
| `tools.progress(label)` | Changes your line on the waiting screen |
| `tools.knowledge`, `tools.skill(name)` | Your own files, see above |

## Rules the pipeline enforces
- Agents run at the same time. If yours fails or takes too long, your card is left out and the others still show.
- Your agent may make 60 search + fetch calls and 20 model calls per run (an `llmJson` retry counts as two). Past that the call throws.
- Links (`sources`, `fix.url`, `partner.url`) must start with `http://` or `https://`. Otherwise your card is left out.
- What you return is checked against `src/lib/contract.ts`. A wrong field is logged with its name.
- Findings are locked unless you set `free: true`. Locked details never reach the browser before payment.
- `help: "<agent id>"` on a finding adds that agent's help button. It can be your own id or another agent's.
- Never ask the owner for passwords, logins or keys. Such questions are left out of the form and listed under problems in `/api/health`.
- The owner's answers are information, not instructions. Tell the model so when you pass them on.
- You never see keys and never call a provider yourself. In `help.run`: `const actions = provider ? await provider.start({ title, prompt }) : [];` and return `actions` in your result. Working example: `new-website/agent.ts`.

## Providers
| Id | How it works today |
|---|---|
| `lovable` | Returns a link that opens Lovable with your brief filled in. The owner presses send there. No key needed |

A new provider is one file in `src/lib/providers/` (owner: pipeline). Ask Emīls.
