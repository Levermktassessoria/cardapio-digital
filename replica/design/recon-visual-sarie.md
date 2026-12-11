# Visual recon: "سريع / Sarie" admin dashboard (Behance)

Scope: **visual system only** — card/button/sidebar/chart/table styling, spacing,
type scale, color roles. Nothing about Sarie's product, flows or data model is
relevant here (it's a food-delivery ecosystem, not a menu/ordering app); this
is purely a style reference for cardapio-digital's own admin, applied with
cardapio-digital's own brand colors (never Sarie's).
Source: https://www.behance.net/gallery/258575591/sarie (viewed live via
browser, 2026-12-11 — screenshots not saved as files, measured directly from
the live page instead).

## Colors (as documented by the source project itself, "03 / VISUAL IDENTITY")

| role (their name) | hex | role here |
| --- | --- | --- |
| PRIMARY | #FF6A00 | accent — **replaced** by our own brand gradient (#964812 → #FF9843), never copied |
| DARK | #1C0B05 | dark-mode page background / sidebar |
| INK | #182236 | (unused — too close to DARK for our needs) |
| SUCCESS | #19B879 | success/positive-delta color |
| SURFACE | #FFF8F1 | light-mode page background (warm off-white, not pure white) |

Status pill colors observed in the "Component States" panel: Active = green
(~matches SUCCESS), Pending = amber/gold (~#F0A93B), Cancelled = red (~#E54D4D).

## Type scale ("04 / TYPOGRAPHY")

Documented directly: **48 / 32 / 24 / 16**, "Arabic-first, clear hierarchy" —
snaps cleanly onto a standard 12/14/16/20/28/40-ish scale; we'll use
16/20/24/32/40 (adding a `sm`/`xs` below 16 for captions/badges, which the
source didn't spell out but every screen clearly uses for labels/timestamps).

## Spacing ("05 / COMPONENTS & AUTO LAYOUT")

Documented directly: **8 / 16 / 24 / 32**, "consistent spacing". Button/badge
internal anatomy (icon / label / action) uses 16px gaps between slots.

## Components observed

**Buttons** ("COMPONENT STATES" panel) — fully pill-shaped (`rounded-full`),
two variants:
- Primary: solid orange fill, bold white label, no border.
- Secondary: transparent/white fill, orange border + orange label.

**Status badges** — same pill shape, solid color fill (no border), bold white
label. Active (green) / Pending (amber) / Cancelled (red).

**Stat card** (used across every dashboard module — Analytics, Revenue,
Orders, Users, Reports): rounded-2xl card, light/cream surface, generous
padding. Layout: small label top-left (muted), big bold number below it,
colored circular icon badge top-right, small "+X%" delta chip (green/red)
near the bottom. 4 of these in a row at the top of every module.

**Charts**: three styles seen, always inside a card with a title:
- Donut/pie (categorical, 3-4 segments, big number centered) — used for
  "order sources" type breakdowns.
- Bar chart — vertical bars in the brand accent color (gradient, darker at
  base lightening toward the top), ascending trend left→right, minimal axis.
- Line chart — 2 series (different colors), smooth curve, light grid.

**KPI list** — a card containing several icon+label+value rows stacked
vertically (not a chart) for things like "avg delivery time", "satisfaction
rate" — simpler than a chart when the metric is a single number + its own
small icon, no need to force everything into a graph.

**Data table** ("top performers" style — top drivers, top restaurants) —
plain rows, avatar/name left, numeric columns right, no heavy borders, a
thin divider between rows, pill status/rating chips inline where relevant.

**Filter bar** (top of every module) — row of pill-shaped dropdown filters
(date range, type, source), light fill + thin border + chevron, sits above
the stat-card row. One primary button (e.g. "Export") top-right of the
filters, orange filled pill.

**Search bar** (global, in the top header) — pill-shaped, icon-left (RTL:
icon on the inner/right edge), light fill in their light-mode header. We're
deliberately diverging here per the user's explicit instruction: in OUR dark
mode, every surface showing typed text (search included) must itself be dark
(not light), because our dark-mode text is white — a light search bar with
white text would be unreadable. Source dashboard mockups don't show a true
dark-mode search variant to copy, so this is a reasoned extension, not a
measurement.

**Sidebar** — full-height, dark background in every dashboard module shown
(even though the source's marketing copy frames this as just "the admin
screens," not an explicit dark-mode toggle) — icon + label nav items stacked
vertically, generous vertical padding per item, the active item gets a solid
orange pill/rounded-rect fill behind it (not just a colored icon or
underline).

## Deliberate departures from the literal reference (per explicit user instruction)

1. **Brand color**: Sarie's PRIMARY (#FF6A00) is never used — our accent is
   a two-stop gradient `#964812 → #FF9843` everywhere Sarie used flat
   PRIMARY (buttons, active nav, chart bars, deltas).
2. **Dark-mode card surface**: Sarie's own dashboard mockups keep stat
   cards/charts on a light cream surface (`SURFACE #FFF8F1`) even though the
   page background and sidebar are dark — i.e., their "dark mode" is really
   "dark chrome, light content." The user explicitly asked for something
   stricter: in our dark mode, **all text must be white**, which only works
   if the surfaces that text sits on are also dark. So in our dark mode,
   cards get a dark (not cream) surface, one step lighter than the page
   background for separation — SURFACE stays as the LIGHT-mode card color
   only. This is the one place we design past the reference instead of
   copying it, because the user specifically flagged the risk ("as letras
   serão brancas, as barras não podem ser claras") and asked us to reason
   it through, not copy blindly.
3. **Search/input fields in dark mode**: same reasoning — dark fill, not
   light, in dark mode specifically.

## Not applicable here (vs. a normal replica-design clone)

No flows, no data model, no feature matrix — cardapio-digital's own
functionality, routes and data are completely unchanged by this work. This
recon exists only to extract measurable style values (color roles, scale,
component anatomy) to re-implement as our own design system.
