---
name: share-cards
description: Generate Open Graph / social share cards (1200x630 PNG) for web pages from a config file, rendered with headless Chrome. Use when a page previews as a bare link, when adding og:image tags, when share cards look wrong or duplicated across pages, or when asked to make something shareable.
---

# Share Cards

A page without an `og:image` previews as a bare link. This skill renders 1200×630
cards from a config file so every page in a project gets one, consistently, from one
command.

The scripts in `scripts/` are working code, not examples. Copy them into the project
(conventionally `scripts/og/`) and edit `cards.json`.

## Before generating anything: check what's actually there

Two failure modes look identical from the outside and need opposite fixes.

```bash
# tags present?
curl -sL https://<host>/<path> | grep -oE '<meta (property|name)="(og:image|twitter:image)"[^>]*'

# does the referenced image actually exist?
curl -sL -o /dev/null -w '%{http_code} %{content_type} %{size_download}\n' <og:image url>
```

- **No tag** → the page never had a card.
- **Tag present, image 404s** → the card was deleted or never deployed.
- **Tag present, image 200** → a card exists. Look at it before regenerating. It may
  be fine, or it may be **the same artwork as another page**, which is worse than
  having none — two products that look like one.

Always check dimensions. The standard is **1200×630** (1.91:1). Anything else gets
cropped unpredictably across platforms.

## Usage

```bash
cp -r scripts/ <project>/scripts/og/
cd <project>
node scripts/og/render.mjs           # render every card
node scripts/og/render.mjs <id>      # render one
```

Each entry in `cards.json`:

| Field | Purpose |
|---|---|
| `id` | Selector for single renders |
| `out` | Output path, relative to project root |
| `theme` | `cream` (light editorial) or `dark` |
| `accent` | Hex — the single accent colour |
| `motif` | Raw HTML for the right-hand visual element |
| `body` | Raw HTML for the type block |

`motif` and `body` are injected as raw HTML; everything else is escaped. Keep the
motif clear of the type column or they collide.

## The three bugs this pipeline already solves

Each of these cost real time. They are silent — the render succeeds and the output
is wrong.

### 1. WSL2 headless Chrome under-paints the viewport

**Symptom:** the bottom of the card is blank. Elements are laid out correctly —
`getBoundingClientRect()` reports the right coordinates — but anything below roughly
540px never paints. The PNG is the right dimensions, so nothing looks broken.

**Cause:** `--window-size` does not reliably set the capture viewport on WSL2.

**Fix, already in `render.mjs`:** render at **1200×900** and crop to 1200×630.

```js
'--window-size=1200,900',
// then: PIL crop((0, 0, 1200, 630))
```

Diagnose it by sampling pixels rather than trusting your eyes:

```python
from PIL import Image
px = Image.open('card.png').convert('RGB').load()
print([px[600, y] for y in (70, 300, 570, 624)])   # uniform = not painted
```

### 2. Fonts resolve against the build directory, not the script

`@font-face` URLs resolve relative to the **generated HTML**, not to `render.mjs`.
The page renders in a fallback face and looks merely "a bit off" rather than broken.

`render.mjs` writes into `scripts/og/.build/`, so font paths are `../fonts/`.

Confirm the real face loaded — do not eyeball it. A fallback sans is easy to miss at
a glance.

### 3. Escaping swallows the layout

`motif` and `body` contain HTML and must not be escaped; every other field must be.
Escape the HTML fields and the card renders your markup as visible text. Escape
nothing and a stray quote in a title breaks the document.

## Design guidance

**One accent colour**, used for the eyebrow, the emphasised word, and the bottom bar.
Two accents fight.

**A motif, not decoration.** The right-hand element should carry information: the
headline number, the product names, the game mechanic. A generic swoosh says nothing
and reads as filler.

**Never reuse artwork across products.** Shared side by side in a chat, two cards
with the same illustration read as the same thing posted twice. Change the subject,
not just the title and the accent.

**Design for the paste, not the page.** The card is seen in a group chat at thumbnail
size, next to other links. Test it small.

## Wiring the tags

```html
<meta property="og:type" content="website" />
<meta property="og:title" content="..." />
<meta property="og:description" content="..." />
<meta property="og:image" content="https://<host>/<path>/og-card.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="https://<host>/<path>/og-card.png" />
```

Absolute URLs only — relative paths break in every crawler.

## After deploying

Confirm the bytes changed, not just the status code. Edge caches serve stale assets
with a 200:

```bash
curl -sL "https://<host>/<path>/og-card.png?cb=$(date +%s)" | sha256sum
sha256sum <path>/og-card.png
```

Different hashes mean the deploy did not take, whatever the CLI reported.

## Using an illustrated background plate

For a richer card, composite type over an illustration. Set `plate` to a `url(...)`
and use the `dark` theme.

The plate must have **an empty region where the type goes** — typically the left
half. Generating one means saying so explicitly: *"the entire left half is empty
dark background with nothing in it, reserved for text added later,"* plus *"no text,
no words, no letters"* or the model will add its own.

Render the plate at 16:9 or wider. `background-size: cover` crops from the centre, so
keep the subject away from the extreme edges, and trim any border the generator adds
— a light frame will show as pale edges on a dark card.
