# Flexit design rules

The look is a clear morning sky: airy, clean and friendly, but confident.
Never childish, never a finance app. Read this before adding or changing a screen.

## The feeling

- Lots of white space. One idea per section.
- White ground. Near-black text. One blue. A serif for the big lines.
- Soft shadows and hairlines instead of outlines.
- Everything arrives calmly: it rises a little and comes into focus. Nothing bounces, tilts or wobbles.

## Colours (`src/app/globals.css`)

| Use | Class | Notes |
|---|---|---|
| Page ground | `bg-paper` / `bg-white` | White. The top of every screen has a faint sky wash from `body`. |
| Quiet panel inside a card | `bg-mist` | For drawers, locked previews, input grounds. |
| Text | `text-ink`, `text-ink-soft`, `text-ink-faint` | Titles, body, small notes. |
| Hairlines | `border-line`, `divide-line` | 1px only. |
| The accent | `text-accent`, `bg-accent`, `bg-accent-soft`, `text-accent-deep` | Picked states, progress, links. Use sparingly. |
| Good news | `text-leaf`, `bg-leaf`, `bg-leaf-soft` | Gains, done, paid. |
| Mistakes | `text-rose`, `bg-rose-soft` | Form errors only. |
| Card tints | `tint-butter`, `tint-blush`, `tint-sky`, `tint-mint`, `tint-lilac`, `tint-peach` | Only as the ground of a picture or an icon tile. |
| Big light panel | `sky-panel` | The one "special" block on a screen (keep watch, join as a helper). |
| Highlighted phrase | `text-sky-gradient` | At most one phrase per big line. |

`tomato`, `shadow-press` and `font-hand` still exist as old names so nothing breaks. Do not use them.

## Type

- `h1` and `h2` are the serif (Fraunces, weight 600). Use them for the line that says what the screen is about.
- Titles inside cards are `h3`, sans (Inter), weight 600.
- Small label above a title: `<Eyebrow>` (capitals, spaced out, faint).
- Numbers that matter (prices, counts) may use `font-display`.
- There is no handwriting font.

## Shapes

- Cards: `rounded-card bg-card shadow-card`. On hover: `shadow-lift` and a 4–5px lift.
- Buttons are pills (`<Button>`). Inputs are `rounded-2xl`, white, `shadow-card`, and glow blue on focus.
- No 2px black outlines. No hard offset shadows. No rotated cards. No dashed boxes except for a "this is a demo" note.

## The parts (`src/components/`)

| Part | Use it for |
|---|---|
| `Button` (`ui.tsx`) | `primary` (ink pill, the main action), `soft` (white, second choice), `accent` (blue, rare), `light` (white, on a coloured ground), `ghost`. |
| `Eyebrow`, `Pill`, `Page`, `ProgressRing`, `RollingNumber` (`ui.tsx`) | As named. |
| `Reveal` (`ui.tsx`) | Wrap anything that should rise in when scrolled to. Give siblings a growing `delay` (0, 0.06, 0.12 …). |
| `FilterPills` (`ui.tsx`) | A row of choices with a sliding dark background. |
| `PictureCard` (`PictureCard.tsx`) | **Every card in a list.** Picture on top, words below. |
| `CardArt` (`art/CardArt.tsx`) | The picture. Give it `image` (a URL), or `name` (one of our scenes), or just `icon` + `tint`. |
| `IconTile` (`art/CardArt.tsx`) | The small square version for rows, where a full picture is too much. |
| `Sky` (`Sky.tsx`) | The drifting-cloud sky. Hero and the research screen only. |
| `Fresh` (`Fresh.tsx`) | Wrap a screen that holds typed or "busy" state (a form, a pay button). The framework keeps recent screens alive in the background, so without it a second visit shows the old field. The browser's Back button keeps the screen as it was on purpose, so a "busy" flag also needs `useLayoutEffect(() => () => setBusy(false), [])` (see `Hero.tsx`). |

## Cards always have a picture

A card is a picture plus a description. Never a card with only text.
`artForCard(card)` picks the scene from the card's `id`, then its `icon`. A card it does not know still gets a finished-looking picture from its icon. The backend can send `image` on a card to use a real photo instead.

## Motion

- Use `EASE` from `ui.tsx` (`[0.22, 1, 0.36, 1]`) for entrances; 0.5–0.8s.
- Entrance: `opacity 0 → 1`, `y 16–24 → 0`, optional `blur(6px) → 0`. Stagger lists by 0.05–0.08s.
- Hover: lift 4–5px with a soft spring (`stiffness 300, damping 24`). Press: `scale 0.97`.
- Moving one choice to another: a shared `layoutId` so the background slides.
- Loops must be slow (clouds, a gentle pulse). No bobbing, no spinning for decoration.

## Words

Plain words for busy owners. Say "check-up", "plan", "helpers", "more customers". Avoid "audit", "dashboard", "SEO", "CRM", "analytics".
