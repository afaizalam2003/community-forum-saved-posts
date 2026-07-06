# DESIGN — "The Card Catalog"

The feature is bookmarking, so the interface is styled as a **library card
catalog**: every post is an index card, and saving a post drapes a satin
ribbon over its edge and rubber-stamps the card. One saturated accent, one
atmosphere, and the save state is the loudest element on the page — the
interaction *is* the product.

## Tokens (`src/app/globals.css`)

| Token | Value | Role |
|---|---|---|
| `--paper` / `--paper-deep` | `#F5F0E4` / `#ECE4D2` | parchment reading surface + vignette |
| `--card` | `#FDFBF4` | the index card |
| `--band` / `--band-deep` | `#2B2117` / `#211910` | espresso "ledger spine" masthead |
| `--ink` | `#211C15` | text |
| `--slate` | `#6D6454` | meta text (AA on parchment) |
| `--ribbon` / `--ribbon-deep` | `#BD3D0B` / `#92300A` | **the one accent** — satin bookmark |
| `--ribbon-lift` | `#E2703D` | accent on the dark band (AA on `--band`) |
| `--ribbon-bg` | `#F9ECDD` | tint behind saved cards |
| `--gold` | `#A98A52` | foil hairline under the masthead |
| `--focus` | `#2563EB` | keyboard focus ring |

## Type

- **Display:** Fraunces (italic optical sizes) — nameplate, chapter headings,
  card titles.
- **Body:** Newsreader — a reading serif; the whole surface reads like a book.
- **Data:** JetBrains Mono — catalog numbers (`№ p_001`), counts, timestamps,
  control labels. Numbers feel like catalog data.
- Scale: 13 / 15 / 19 / 26 / 42.

## Signature details

- **Ribbon toggle:** a swallow-tailed pennant hanging over the card's top
  edge (`top: -7px`), with a fold shadow when saved. ~200ms tuck animation on
  save, crossfade under `prefers-reduced-motion`. `inset-inline-end` flips it
  to the top-left corner under RTL with zero extra code.
- **Rubber stamp:** a rotated mono "SAVED" chip in the meta row; always
  rendered and revealed via opacity, so toggling causes **no layout shift**.
- **Saved count chip** in the Saved tab — shown only when the full list is
  loaded (never a wrong number mid-pagination).
- **Atmosphere:** parchment radial gradient + SVG `feTurbulence` grain at 5%
  opacity; sienna→gold strip under the masthead echoing the ribbon.
- **Motion budget:** one staggered card reveal on load, the ribbon tuck, and
  a 1px hover lift. Nothing else moves; all of it disabled under
  reduced-motion.

## Quality floor

AA contrast on both surfaces, visible `:focus-visible` rings, full RTL
mirroring (logical properties throughout), mobile stack at 600px, skeleton
index cards for loading, in-voice empty/error states, and every string —
including the stamp — from the i18n catalog.
