# Design — Zaid Ahmad Portfolio

Locked design system. Every page reads this before emitting code.
Do not regenerate per page — extend or amend this file when the system needs to grow.

## Genre
modern-minimal

## Macrostructure family
- Portfolio page (index.html): thin identity block → project list with a working model → experience → contact
- Project pages: title and lead → the working model → long document with a side rail (facts, links, contents) → next project

## Working models
Every project is shown by a small working model of what it does (static/js/models.js), not a screenshot. The list and the project page use the same one.
- Real data or real rules from the project, and the note under it says what is simplified
- Canvas drawn with tokens only (lines use --color-line), one accent. The dragon's LCD and the DS screens keep their own colours
- Anything you can do with the mouse also has a real button, select or slider under the picture
- Only the model on screen runs. With reduced motion nothing moves by itself
- Uncertain or predicted data never looks like confirmed data

## Theme

Zero-chroma neutrals. Single chromatic accent: electric blue oklch 264°.
Full dark/light dual-mode. Dark is the default.

```
--color-paper    light: oklch(99% 0 0)    dark: oklch(5.5% 0 0)
--color-paper-2  light: oklch(96% 0 0)    dark: oklch(8.5% 0 0)
--color-paper-3  light: oklch(92% 0 0)    dark: oklch(12% 0 0)
--color-ink      light: oklch(10% 0 0)    dark: oklch(95% 0 0)
--color-ink-2    light: oklch(38% 0 0)    dark: oklch(74% 0 0)
--color-ink-3    light: oklch(50% 0 0)    dark: oklch(60% 0 0)
--color-rule     light: oklch(88% 0 0)    dark: oklch(22% 0 0)
--color-line     light: oklch(82% 0 0)    dark: oklch(33% 0 0)
--color-accent   light: oklch(54% 0.18 264)  dark: oklch(73% 0.14 264)
--color-danger   light: oklch(52% 0.19 25)   dark: oklch(70% 0.17 25)
--color-focus    (same as accent)
--color-success  light: oklch(49% 0.15 150)  dark: oklch(65% 0.17 150)
```

ink-3 is the faintest text colour allowed: it keeps 4.5:1 on every paper. Never fade text further with opacity.

## Typography

- Display: Inter, weight 700, tracking -0.035em
- Body:    Inter, weight 400, tracking 0, line-height 1.75–1.85
- Mono:    JetBrains Mono, weight 400–500 — dates, labels, tech pills, code only
- Display anchor: clamp(3rem, 7vw, 5.25rem)

Two-font system. Inter for prose. JetBrains Mono for precision details.
No italic serif. No decorative display faces.

## Spacing

4-point named scale. Pages use named tokens only — no raw rem values.

```
--space-3xs: 0.25rem   --space-2xs: 0.5rem    --space-xs: 0.75rem
--space-sm:  1rem      --space-md:  1.5rem    --space-lg: 2rem
--space-xl:  3rem      --space-2xl: 4.5rem    --space-3xl: 7rem
```

## Motion

Easings:
- --ease-out:    cubic-bezier(0.16, 1, 0.3, 1)
- --ease-in:     cubic-bezier(0.7, 0, 0.84, 0)
- --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)

Durations: --dur-short: 180ms · --dur-mid: 320ms · --dur-long: 500ms

Reveal pattern: opacity + translateY(14px) on initial load only.
No scroll-triggered reveals on project content pages.
Spatial motion collapses to opacity-only at ≤150ms under prefers-reduced-motion.
Animate transform, opacity and clip-path only — never layout properties.

Transitions (each belongs to one control, don't spread them around):
- Pill glide: main nav and project filters. One tinted layer clipped to the active tab (transitions.js)
- Toggle squash: theme toggle, every page (script.js)
- Button to progress: contact form send button. Fill collapses to a bar, reopens with a check (script.js)
- Skeleton handoff: PDF pages, only while something is really loading (pdf-core.js)
- Model grows: the chosen model in the project list becomes the one on top of its page (view transition, styles.css)
- Magnetic button: "Get in touch" only, 6px at most, mouse only (transitions.js)
- Origin aware: the full terminal grows out of the hero terminal and shrinks back into it (terminal.js)

## Microinteractions stance

- Silent success — no celebratory toasts
- Hover: subtle background fill (paper-2), no scale transforms on text elements
- Sprite float: translateY only, 3.5s period
- Interactive links: translateX/Y on arrow indicators only
- Focus rings: 2px solid accent, instant (never animated)

## CTA voice

- Primary: filled ink background, paper text, mono font, small border-radius
- Secondary: outlined rule border, ink-2 text, same mono font
- Link CTAs: typographic arrow ↗ or → suffix

## Nav & Footer

- Nav: N5 Floating pill — fixed top-center, blur backdrop, pill border-radius
- Footer: Ft2 Inline rule single line — mono font, hairline rule above, minimal

## Easter eggs (preserve across all pages)

- terminal.js — Ctrl+Shift+L, snake game, fastfetch
- pokemon-battle.js + pb/*.js — Gen 5 battle vs N at N's Castle, started from the terminal (`sudo apt install pokemon`)
- nullion.js — Nullion (first called Segfault), the daily CS trivia game (`sudo apt install nullion`, or `?nullion`; the old `segfault` command and `?segfault` still work): opens the game full-screen in an iframe. The game is its own Cloudflare Worker + D1 (repo ~/Documents/GitHub/Projects/Segfault, built on OpenKrillion, MIT): CS and CS culture prompts, zooming from a desk to one bit
- Theme toggle — SVG sun/moon morph, audio tick

The sprite toggle (Zekrom dark ↔ Reshiram light) is part of the brand identity.
Keep .hero-zekrom, .hz-dark, .hz-light class names on all index.html rebuilds.

## What pages MUST share

- The --color-* token system
- Inter + JetBrains Mono font stack
- The accent colour (electric blue) and its placement
- The CTA voice (id-btn pattern)
- Section heading rhythm (mono uppercase label above content)
- The floating pill nav on index; back-link topbar on project pages

## What pages MAY differ on

- Macrostructure within the page-type family
- Which working model stands on top of a project page

## Exports

See tokens.css at project root for the full token set.
