# cardapio-digital admin — component specs

Design system built from `recon-visual-sarie.md` (visual patterns) using our
own tokens (`tokens.json`) — our brand colors, our copy, our icons (Lucide).
Light and dark mode share every role name; only values swap.

---

## Button

```
variants   primary, secondary, ghost, danger
sizes      sm 32px, md 40px, lg 48px
radius     pill (999px) — matches the reference exactly
```

- **primary**: `background: linear-gradient(135deg, accent-start, accent-end)`,
  `color: on-accent`, bold (600), no border.
  **Known contrast exception**: white-on-#FF9843 (the gradient's lightest
  corner) measures 2.14:1, below the 3:1 UI floor — the brand hex is fixed,
  so mitigate instead of changing it: `font-weight: 700` +
  `text-shadow: 0 1px 2px rgba(0,0,0,.35)` on every primary-button label,
  and bias the gradient angle (135deg, top-left dark → bottom-right light)
  so the label's own baseline sits closer to the `accent-start` half. Treat
  this as load-bearing, not optional — dropping the text-shadow in a future
  refactor silently breaks accessibility.
- **secondary**: transparent/`surface` fill, `1.5px solid accent-start`
  border, `accent-start` text.
- **ghost**: no fill, no border, `text` color, `surface` on hover.
- **danger**: solid `danger`, `on-accent` text — for destructive confirms only.
- states: default, hover (8% darken/lighten), active (12%), focus-visible
  (2px ring, `accent-end`, 2px offset), disabled (40% opacity, no pointer),
  loading (label stays for screen readers, spinner replaces icon slot only).
- a11y: real `<button>`, visible focus ring in both modes, `aria-busy` while
  loading.
- used on: every admin page (forms, confirms, exports, nav actions, the
  shared `ConfirmDialog`).

## Card

```
radius     lg (16px) for content cards, xl (20px) for stat cards
padding    24px (space[5]) desktop, 16px (space[3]) mobile
shadow     tokens.shadow.card
```

- light mode: `surface` (#FFFFFF) on `bg` (#FAFAFA) — the 2-step split from
  the reference's own cream-on-dark pattern, just inverted to stay light.
- dark mode: `surface` (#211B17) on `bg` (#141110) — **deliberately not** the
  reference's literal light-cream-card choice (see recon doc §"departures")
  — our dark mode keeps every surface dark so `text: #FFFFFF` stays legible
  everywhere, not just on the page chrome.
- border: 1px `border`, barely visible — the shadow does the separation
  work, the border is a hairline fallback for users with shadows disabled
  (prefers-reduced-transparency / high contrast mode).

## StatCard (dashboard metric card)

Reference pattern, 4-up grid at the top of every dashboard section:
```
label (text-muted, sm)         [icon badge, top-right, colored circle]
value (text, display, bold)
delta chip (success/danger, xs, pill, "+12%"/"-3%")
```
- icon badge: 40px circle, colored fill at 15% opacity + full-opacity icon,
  color varies per metric (not just accent — matches the reference's
  multi-color badge row: green/blue/orange/purple distinguish metric
  *categories* at a glance, so keep a small fixed palette of 4-5 badge
  colors, not just accent everywhere).
- responsive: 4-up desktop → 2-up tablet → 1-up mobile, same card.

## Sidebar (nav)

```
width      260px desktop, collapsible to 72px (icons only), drawer on mobile
```
- **always dark**, in both light and dark mode — `color.*.sidebar` — this
  was explicit in the brief ("menu lateral preto") and matches the
  reference, which keeps its sidebar dark across every module screenshot
  regardless of the rest of the UI.
- nav item: icon + label, 44px row height, 16px horizontal padding
  (space[3]/space[4] mix).
- active item: solid `accent` gradient pill fill behind icon+label (not
  just a colored icon or underline — matches the reference precisely),
  `sidebar-text` stays white on top of it (contrast here is fine — the
  active pill is a small, bold-weight label, and we already carry the same
  text-shadow mitigation as the primary button).
- inactive item: `sidebar-text-muted`, hover → `sidebar-text` + 6% white
  overlay.

## SearchInput

```
radius     pill
height     40px (md)
```
- icon: leading, `text-muted`.
- light mode: `surface` fill, `border-input` border.
- dark mode: **`surface` fill (dark), not light** — this is the one the
  user flagged explicitly: a light search bar in dark mode would make its
  own white input text unreadable, so the field's fill always follows the
  *page's* mode, never a fixed light default. Border uses the dark
  `border-input` (already contrast-checked above).
- focus: 2px ring `accent-end`, border becomes `accent-start`.
- used on: global header search, every admin list/table page's own filter
  search (cardápio, pedidos, equipe, etc.) — same component everywhere, no
  per-page reimplementation.

## FilterPill / Dropdown

Pill-shaped select-style control (date range, category, status filter),
matches the reference's filter row above every dashboard module:
```
height     36px
radius     pill
```
- unselected: `surface` fill, `border` border, `text` label, chevron icon.
- **selected/active state (new requirement, not just copied from the
  reference)**: solid `accent` gradient fill, `on-accent` text — this is
  the mechanism for "qual data estamos olhando": the dashboard's date-range
  filter pills use this active style so there is always a visibly
  highlighted pill showing which range is currently applied, same pattern
  as the cardápio category chips already used elsewhere in the app.

## Badge / Status pill

```
radius     pill
height     24px (sm), 28px (md)
```
- solid fill per status: success/warning/danger roles, `on-accent`-style
  white text, bold (matches reference's Active/Pending/Cancelled exactly).
- generic/neutral badge: `border` 1px + `text-muted`, no fill — for
  non-status tags (e.g. counts, categories).

## Chart container

Every chart (bar/line/donut) lives inside a plain `Card`, title top-left,
optional small filter/legend top-right.
- **bar chart**: bars filled with the `accent` gradient (vertical,
  135deg-ish, dark at base → light at top — mirrors the reference's
  orange-gradient bars exactly), rounded top corners only.
- **line chart**: up to 2-3 series, `accent-end` for the primary series,
  `success`/`text-muted` for secondary series, light `border`-colored grid.
- **donut/pie**: categorical palette (reuse the same 4-5 badge colors from
  StatCard, not raw accent, so a single metric category reads consistently
  whether it's a badge, a pill, or a chart segment), big number centered.
- dark mode: grid lines and axis labels switch to `text-muted` (never pure
  `border` gray, which would vanish on the dark surface).

## Table (list/data table)

- row height 56px, 1px `border` divider between rows (no heavy borders,
  matches the reference's plain-row "top performers" tables).
- header row: `text-muted`, `sm`, no fill (not a separate dark header bar —
  keep it quiet, let the data read).
- row hover: `bg`-on-`surface` tint (2-4% overlay), not a full color change.
- inline status/rating uses the Badge component, never raw colored text.

## Theme toggle

Small control in the top header (sun/moon icon), persists the choice
(localStorage + respects `prefers-color-scheme` on first load, same
convention most dashboards use). Implemented as a `.dark` class on `<html>`
(Tailwind `darkMode: 'class'`) so every token-based utility
(`bg-surface text-muted` etc.) just works without per-component conditionals.
