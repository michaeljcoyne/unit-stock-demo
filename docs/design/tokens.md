# Design tokens

Taken from the owner's Claude Design export **v2** (`source/Unit Stock.dc.html` and the `tokens` and
`components` screens of `source/Unit Stock App.dc.html`; task #7027 attachment 19549, approved in
decision #3059). Values are copied from the export except where a deviation is listed below. See
[README.md](README.md) for the screens and [frames/system--tokens-light.png](frames/system--tokens-light.png),
[frames/system--tokens-dark.png](frames/system--tokens-dark.png) for the rendered sheets.

**Theme.** Build **light and dark**. Light is the `:root` set, dark is a second set under a
`[data-theme="dark"]` selector, and a `color-scheme` is declared for each. Components read only the
custom properties, never a literal colour.

- **Follows the system until clicked.** With no stored choice, the theme is the OS setting
  (`prefers-color-scheme`), and it follows it live. Pressing the toggle sets an explicit theme
  and stops following the system. The export keeps the choice in memory only; the build may persist it
  (a cookie, so the server can render the right theme without a flash).
- **Toggle.** A pill button, 32px high, a half-filled circle icon and the label of the theme it
  switches **to** ("Dark" while light, "Light" while dark), `title` and `aria-label` "Switch to dark
  theme" / "Switch to light theme". It sits in the app header (before the user) and at the top right
  of the sign-in screen.

**Deviations from the export (owner decision #3059):**

1. **Dark placeholder text is `--ink3` (`#938F87`).** The export's dark placeholders measured 3.74:1,
   below AA. Style `::placeholder` with `color: var(--ink3)` in both themes (about 5.4:1 on the dark
   input surface).
2. **Custom property names are kebab-case** (`--accent-ink`, `--ok-bg`, `--reserved-bg`, `--neg-ink`)
   so they map into Tailwind v4 `@theme` entries. Values are unchanged.

## Fonts

- **Hanken Grotesk** (400, 500, 600, 700) for all UI text. Load it with `next/font/google`.
- **JetBrains Mono** (400, 500) for SKUs only.
- Tabular figures: the export sets `font-variant-numeric: tabular-nums` on the whole app root, so every number is tabular. Antialiased font smoothing is set there too.

## Colour (light)

`:root`, and the fallback when no theme is chosen and the system is light.

```css
:root {
  --bg: #f6f5f2;            /* page background */
  --surface: #ffffff;       /* cards, table, inputs */
  --sunken: #f0eee9;        /* hover, readouts, active nav item */
  --ink: #1d1c1a;           /* primary text */
  --ink2: #5f5c56;          /* secondary text */
  --ink3: #6f6b64;          /* labels, meta, placeholders */
  --line: #e6e3dc;          /* dividers */
  --line2: #d5d1c8;         /* input borders */

  --accent: oklch(0.48 0.12 255);       /* primary action, focus, links */
  --accent-ink: #ffffff;                /* text on --accent */
  --accent-soft: oklch(0.94 0.025 255);

  /* Status pills: background and text pair per status */
  --ok-bg: oklch(0.95 0.035 150);       /* In stock */
  --ok-fg: oklch(0.42 0.09 150);
  --reserved-bg: oklch(0.95 0.045 80);  /* Reserved */
  --reserved-fg: oklch(0.46 0.09 65);
  --sold-bg: #eceae5;                   /* Sold */
  --sold-fg: #55524c;
  --off-bg: oklch(0.95 0.03 25);        /* Written off */
  --off-fg: oklch(0.48 0.13 25);

  --neg: oklch(0.52 0.15 25);           /* negative margin, destructive text and button fill */
  --neg-ink: #ffffff;                   /* text on the destructive button */

  color-scheme: light;
}
```

The export names these `--bg`, `--surface`, `--sunken`, `--ink`, `--ink2`, `--ink3`, `--line`,
`--line2`, `--accent`, `--accentInk`, `--accentSoft`, `--okBg`, `--okFg`, `--resBg`, `--resFg`,
`--soldBg`, `--soldFg`, `--offBg`, `--offFg`, `--neg`, `--negInk`. The build uses kebab-case (`--accent-ink`,
`--ok-bg`, `--reserved-bg`) so they map cleanly into Tailwind v4 `@theme` entries; the values are
unchanged.

| Token | Use | Light | Dark |
|---|---|---|---|
| `--bg` | Page background | `#f6f5f2` | `#131312` |
| `--surface` | Cards, table, inputs | `#ffffff` | `#1b1b19` |
| `--sunken` | Hover, readouts | `#f0eee9` | `#232321` |
| `--ink` | Primary text | `#1d1c1a` | `#eceae5` |
| `--ink2` | Secondary text | `#5f5c56` | `#a6a39c` |
| `--ink3` | Labels, meta, placeholders | `#6f6b64` | `#938f87` |
| `--line` | Dividers | `#e6e3dc` | `#2b2a27` |
| `--line2` | Input borders | `#d5d1c8` | `#3b3a36` |
| `--accent` | Primary action, focus | `oklch(0.48 0.12 255)` | `oklch(0.74 0.11 255)` |
| `--ok-fg` | In stock | `oklch(0.42 0.09 150)` | `oklch(0.83 0.10 150)` |
| `--reserved-fg` | Reserved | `oklch(0.46 0.09 65)` | `oklch(0.86 0.10 80)` |
| `--sold-fg` | Sold | `#55524c` | `#b8b5ae` |
| `--off-fg` | Written off | `oklch(0.48 0.13 25)` | `oklch(0.82 0.10 25)` |
| `--neg` | Negative margin, destructive | `oklch(0.52 0.15 25)` | `oklch(0.72 0.14 25)` |

## Colour (dark)

Applied under `[data-theme="dark"]`, and when no theme is chosen and the system is dark
(`@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ... } }`). Same names, same
use. Every token has a dark value, including the pill backgrounds, the focus ring and both
"text on" tokens.

```css
[data-theme="dark"] {
  --bg: #131312;
  --surface: #1b1b19;
  --sunken: #232321;
  --ink: #eceae5;
  --ink2: #a6a39c;
  --ink3: #938f87;                      /* raised from the export's first draft for AA */
  --line: #2b2a27;
  --line2: #3b3a36;

  --accent: oklch(0.74 0.11 255);
  --accent-ink: #10131a;                /* text on --accent */
  --accent-soft: oklch(0.30 0.05 255);  /* focus ring */

  --ok-bg: oklch(0.30 0.05 150);
  --ok-fg: oklch(0.83 0.10 150);
  --reserved-bg: oklch(0.32 0.05 75);
  --reserved-fg: oklch(0.86 0.10 80);
  --sold-bg: #2b2a27;
  --sold-fg: #b8b5ae;
  --off-bg: oklch(0.30 0.06 25);
  --off-fg: oklch(0.82 0.10 25);

  --neg: oklch(0.72 0.14 25);
  --neg-ink: #1a0f0d;                   /* text on the destructive button */

  color-scheme: dark;
}
```

In both themes `::placeholder { color: var(--ink3); }` (deviation 1 above).

**Contrast, measured on the export by the owner session (computed colours, every visible text node):**
light passes AA on every screen (lowest 4.57:1); dark passes AA on every screen (lowest 5.36:1) except
input placeholders, which were 3.74:1 and are fixed by deviation 1. Re-measure the build the same way.

## Type scale

| Name | Size / weight | Used for | Sample |
|---|---|---|---|
| Display | 36 / 600 | Price on the unit detail page | £1,149 |
| Title | 28 / 600 | Page titles (Sign in, Receive stock, unit title) | Receive stock |
| Heading | 16 / 600 | Section headings, empty state heading | No units match |
| Body | 14 / 400 | Default text, line-height 1.45 | Booked in as Ex-display |
| Label | 13 / 500 | Form labels | Condition |
| Meta | 12 / 400 | Who and when, helper text | Dana Okafor · 18 Nov 2026 |
| Mono | 13 / 400 | SKUs (JetBrains Mono) | MB-000187 |

Letter-spacing is `-0.02em` for sizes above 20px and `0` below. Line-height is 1.2 for the scale
above, 1.45 for body copy.

```css
:root {
  --font-ui: "Hanken Grotesk", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, monospace;
  --text-display: 36px;
  --text-title: 28px;
  --text-heading: 16px;
  --text-body: 14px;
  --text-label: 13px;
  --text-meta: 12px;
}
```

## Spacing

A 4px base. The export's scale, in px: `4, 8, 12, 16, 20, 24, 32, 48, 64`.

```css
:root {
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-12: 48px;
  --space-16: 64px;
}
```

## Radius

| Token | Value | Used for |
|---|---|---|
| `--radius-sm` | 4px | Tags, small chips |
| `--radius-md` | 8px | Buttons, inputs |
| `--radius-lg` | 12px | Cards, table, photo placeholder |
| `--radius-full` | 999px | Pills, avatars |

## Sizes seen in the frames

Not part of the token sheet, but consistent across the screens, so the build should match them:

- Inputs and primary buttons are 44px high; demo sign-in buttons are at least 48px high.
- The app header has a 60px minimum height and a content width capped at 1200px with 20px side padding.
- The layout switches from table to cards, and from one header row to two, below 720px wide.
- Status pills: 12px text at weight 500, a small dot before the label, padding `3px 10px 3px 8px`.
