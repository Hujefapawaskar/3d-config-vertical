# Custom Canopy Tent — 2D/3D Product Configurator

An interactive configurator for a custom printed canopy tent: pick the tent, design each of the eight
printable panels with colours, logos and text in a 2D editor, watch the result live on a 3D model,
get a server-computed price, download a production proof and add the configured product to a Shopify
cart. It runs standalone or embedded in a storefront through an iframe.

Built with **React 19 + TypeScript**, **three.js / React Three Fiber**, **Konva**, **Tailwind CSS v4**,
**GSAP**, **zustand**, **zod** and **jsPDF**.

**Live demo:** https://3d-config-vertical.vercel.app · storefront embed demo: https://3d-config-vertical.vercel.app/embed-demo.html

![The design step: the 2D editor of the selected panel next to the live 3D preview](docs/screenshots/ui-desktop-design.png)

More screenshots: [tent options](docs/screenshots/ui-desktop-tent.png) ·
[review & add to cart](docs/screenshots/ui-desktop-review.png) · [mobile](docs/screenshots/ui-mobile-design.png) ·
[panel mapping check](docs/screenshots/mapping-8x8-front.jpg)

## Contents

1. [Quick start](#quick-start)
2. [What it does](#what-it-does)
3. [Architecture](#architecture)
4. [The 3D model and "no deformation"](#the-3d-model-and-no-deformation)
5. [2D ↔ 3D synchronization](#2d--3d-synchronization)
6. [Configuration data](#configuration-data)
7. [Pricing](#pricing)
8. [Shopify integration](#shopify-integration)
9. [Production PDF](#production-pdf)
10. [Embedding](#embedding)
11. [Performance](#performance)
12. [Adding another product](#adding-another-product)
13. [Quality](#quality)
14. [Decisions, trade-offs and next steps](#decisions-trade-offs-and-next-steps)

## Quick start

Requires Node.js 22.18 or newer.

```bash
npm install
npm run dev          # http://localhost:5173
```

| Page               | What it shows                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `/`                | The configurator (standalone).                                                                                               |
| `/embed-demo.html` | A demo storefront page embedding the configurator through `embed.js`, with a demo cart that shows the exact Shopify payload. |

| Script                             | Purpose                                                                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`                    | Type-checks the app and the Node scripts, then builds to `dist/`.                                                                |
| `npm test`                         | Unit tests (Vitest), including the geometric no-deformation proof.                                                               |
| `npm run lint` / `npm run format`  | ESLint / Prettier.                                                                                                               |
| `npm run verify:visual`            | Opens the app in Chrome, labels every panel with its name and photographs every tent size from four sides (`artifacts/visual/`). |
| `npm run models:optimize -- <dir>` | Re-encodes the source GLBs for the web (geometry kept bit-for-bit).                                                              |
| `npm run models:extract`           | Regenerates the print zones from the GLBs.                                                                                       |

No backend is needed: pricing, saved designs, uploads and production documents are served by an
in-browser mock of the API (`VITE_API_MODE=mock`, the default). See [`.env.example`](.env.example) for
all settings.

## What it does

- **Four-step flow** — Tent (size, frame, finish, production time) → Design → Extras (accessories,
  quantity) → Review (summary, price breakdown, production proof, add to cart).
- **Eight independently customizable panels** — four canopy peaks and four valances, each with its own
  background colour and any number of logos and texts (up to 12 per panel).
- **2D editor** (Konva) — move, resize (always proportional), rotate with snapping, centre guides, safe-area
  and printable-shape guides, zoom/pan, undo/redo, keyboard shortcuts, live size readout in inches or cm.
- **Live 3D preview** (React Three Fiber) — the design is painted onto the real tent model as you edit.
  Hover a panel to highlight it, click it to edit it, drag a logo directly on the 3D model, and the camera
  flies to the panel you pick. Frame finish and "canopy only" are visible on the model.
- **Design tools** — panel picker with live thumbnails, colour palette and custom colours, "apply to all",
  text with seven bundled fonts, weights, italic, alignment and colour, image upload (PNG, JPG, WebP, SVG) with
  a print-resolution check, element list with lock/order/duplicate/delete, copy a design to other panels.
- **Dynamic pricing from the API** — every choice shows its price difference, the total updates as you
  design, with a full breakdown (tent, options, artwork fees, accessories, volume discount).
- **Add to cart** — saves an immutable snapshot of the design, generates and uploads the production PDF and
  sends the Shopify cart lines with the configuration attached as line item properties.
- **Production PDF** — selections, price, product shots, print layout, a dimensioned proof per panel and the
  configuration data.
- **Save & share** — a link that reopens the design; drafts are also kept across reloads.
- **Embeddable** — one `<script>` tag on a Shopify product page; responsive from phone to desktop.

## Architecture

The configuration is the **single source of truth**. The 2D editor, the 3D preview, the price, the
production PDF and the cart line are all projections of it; none of them keeps design state of its own.
Everything product-specific is **data**, so the same code configures any printable product.

```mermaid
flowchart LR
  subgraph product["Product data"]
    PD["ProductDefinition<br/>steps · options · sections · rules"]
    PZ["Print zones<br/>(generated from the GLB)"]
  end
  subgraph core["Core — framework-agnostic"]
    ST[("Configurator store<br/>configuration · history · ui")]
    RE["Shared 2D renderer"]
  end
  subgraph features["Features"]
    ED["2D editor<br/>Konva"]
    VI["3D viewer<br/>React Three Fiber"]
    PR["Pricing sync"]
    PDF["Production PDF"]
    CO["Checkout"]
  end
  subgraph services["Services"]
    API["API client<br/>zod contracts"]
    MOCK["Mock backend<br/>pricing engine · storage"]
    CART["Commerce adapters"]
  end
  PD --> ST
  PZ --> ST
  ST --> ED & VI & PR & PDF & CO
  ED & VI & PDF --> RE
  PR & CO & PDF --> API --> MOCK
  CO --> CART --> SHOP[("Shopify cart")]
```

```text
src/
├─ app/                    composition root (App.tsx, bootstrap) and the responsive shell / layout
├─ core/                   framework-agnostic heart of the configurator
│  ├─ model/               types: ProductDefinition, Configuration
│  ├─ configuration/       options, sections, layers, summaries, zod schema, print-quality rules
│  ├─ geometry/            affine maps, polygons, design-mm ↔ UV ↔ texture-atlas spaces
│  ├─ rendering/           the shared renderer (2D editor, 3D texture, PDF), fonts, images
│  └─ store/               zustand store: configuration, history, ui, actions; draft autosave
├─ features/
│  ├─ viewer3d/            React Three Fiber preview: model, print texture, frame finish, picking, camera
│  ├─ editor2d/            Konva editor: stage, interaction layer, transformer, snapping, shortcuts
│  ├─ design-panel/        sidebar design tools: panel picker, colours, elements, properties
│  ├─ options/             option pickers (cards, swatches, lists) with API price hints, quantity
│  ├─ pricing/             quote store, debounced pricing sync, price bar and breakdown
│  ├─ review/              review step, save & share
│  ├─ uploads/             image upload processing, drop zones
│  ├─ checkout/            add-to-cart flow, cart drawer
│  └─ production-pdf/      production PDF (lazy-loaded jsPDF)
├─ services/
│  ├─ api/                 typed HTTP client + zod contracts (pricing, configurations, uploads, documents)
│  ├─ mock-server/         in-browser backend: pricing engine, catalog, routes, IndexedDB storage
│  ├─ commerce/            cart payload builder and adapters (Shopify Ajax, iframe bridge, demo cart)
│  └─ embed/               iframe postMessage protocol and bridge
├─ products/canopy-tent/   the product definition + generated print zones (one folder per product)
├─ ui/                     shared UI primitives and form controls
└─ lib/                    money (integer cents), units, colours, ids
scripts/                   model optimization, print-zone extraction, visual check
public/                    GLB models, embed.js, embed-demo.html
```

**Core principles**

- **Product = data.** `ProductDefinition` (steps, options and their effects, sections, design rules) plus
  print zones generated from the 3D model. Features read these structures; nothing is hard-coded for tents.
- **One store, explicit actions.** A vanilla zustand store holds `configuration` (what the customer orders),
  `history` (undo/redo) and `ui` (selection, step, view). Every change goes through an action; a drag is
  wrapped in `beginInteraction` / `endInteraction` so one gesture is exactly one undo step.
- **One renderer for every output.** `src/core/rendering` draws a panel's artwork for the 2D editor, the 3D
  texture atlas and the PDF. What you see in 2D is, pixel for pixel, what is printed on the model.
- **Contracts at every boundary.** API responses, saved configurations and iframe messages are validated with
  zod. UI code never sees unvalidated data.
- **Adapters for the outside world.** The API transport (mock ↔ live) and the cart (Shopify Ajax ↔ iframe host
  ↔ demo) are swappable without touching the UI.

## The 3D model and "no deformation"

The three supplied GLBs (5×5, 6.5×6.5 and 8×8 ft) are used as delivered — the mesh is never scaled,
simplified or edited.

1. **Optimization without touching geometry** (`scripts/optimize-models.ts`). PNG textures are re-encoded as
   WebP and unused vertex-colour attributes are dropped: **31.9 MB → 7.1 MB** for the three models. The script
   then re-reads both files and fails if a single `POSITION`, `NORMAL`, `TEXCOORD_0` or index value differs.
2. **Print zones from the UV layout** (`scripts/extract-print-zones.ts`). The print fabric's UV islands are
   classified into the eight panels (four peaks, four valances, plus valance hems and the inner lining). For
   each panel the script measures its true size on the 3D surface and computes an affine map from a
   _design space_ to UV, oriented so that "up" on the panel is up and "right" is right as seen from outside.
3. **Design space in millimetres, at the panel's physical aspect ratio.** The UV islands are not uniformly
   scaled (up to ±22 % on the 5×5 valances). Because the design space has the panel's real proportions, the
   design → UV map contains exactly the inverse of that stretch: a circle drawn in the editor is a circle on
   the fabric. `printZones.test.ts` proves it for every triangle of every panel of every model.
4. **Real dimensions.** The 6.5×6.5 model is authored at the same footprint as the 5×5 one. Instead of
   scaling the mesh, each model carries its nominal width and the print zones are scaled uniformly to it, so
   printed dimensions in the editor and the PDF are those of the product that is sold.
5. **glTF conventions.** Textures are created with `flipY = false` and sRGB colour space; images keep their
   aspect ratio in the data model (`width / height` is an invariant enforced by the store), and every resize
   path — handles, inputs, panel-size changes, copying between panels — scales uniformly.

## 2D ↔ 3D synchronization

```mermaid
sequenceDiagram
  participant U as Customer
  participant E as 2D editor
  participant S as Store
  participant V as 3D viewer
  U->>E: drags a logo
  E->>S: beginInteraction('2d')
  loop every pointer move
    E->>S: updateLayer(x, y, transient)
    S-->>V: subscription (outside React)
    V->>V: next animation frame: redraw atlas, upload texture
  end
  E->>S: endInteraction() — one undo step
  U->>V: clicks or drags on the model
  V->>V: raycast → UV → panel → millimetres
  V->>S: selectLayer / updateLayer
  S-->>E: editor re-renders the panel
```

- **2D → 3D.** The editor writes positions in millimetres to the store. The viewer subscribes to the store
  outside React, redraws the 2048² texture atlas at most once per animation frame (`renderPrintAtlas`: panel
  background with bleed, artwork clipped to the panel shape, the model's baked fabric shading multiplied on
  top) and uploads it to the GPU. The canvas uses `frameloop="demand"`, so nothing renders while nothing
  changes.
- **3D → 2D.** A click or drag on the model is raycast to a UV coordinate, mapped to its panel with
  `findZoneAtUv` and to millimetres with the inverse affine map; the result goes through the same store
  actions as the editor.
- **Shared selection.** Hovering a panel (in 3D or in the panel picker) highlights it everywhere; the selected
  panel and element are outlined on the model and get handles in the editor.

## Configuration data

A configuration is plain, versioned JSON (`src/core/model/configuration.ts`, validated by
`src/core/configuration/schema.ts`):

```jsonc
{
  "schemaVersion": 1,
  "id": "cfg_8k2m4q7z",
  "productId": "canopy-tent",
  "options": {
    "size": "8x8",
    "frame": "aluminum",
    "frameColor": "black",
    "production": "rush",
    "addons": ["sandbags"],
  },
  "quantity": 2,
  "sections": {
    "roof-front": {
      "background": "#14213d",
      "layers": [
        {
          "id": "lyr_1",
          "type": "image",
          "name": "logo.png",
          "assetId": "ast_1",
          "x": 1214,
          "y": 1001,
          "width": 620,
          "height": 310,
          "rotation": 0,
          "opacity": 1,
          "locked": false,
        },
        {
          "id": "lyr_2",
          "type": "text",
          "name": "YOUR BRAND",
          "text": "YOUR BRAND",
          "fontFamily": "Montserrat",
          "fontWeight": 800,
          "italic": false,
          "fontSize": 179,
          "color": "#ffffff",
          "align": "center",
          "x": 1214,
          "y": 1324,
          "rotation": 0,
          "opacity": 1,
          "locked": false,
        },
      ],
    },
    // … the seven other panels
  },
  "assets": {
    "ast_1": {
      "id": "ast_1",
      "name": "logo.png",
      "mimeType": "image/png",
      "width": 1600,
      "height": 800,
      "src": "data:image/webp;base64,…",
      "originalUrl": "https://cdn…/logo.png",
      "originalWidth": 3200,
      "originalHeight": 1600,
    },
  },
  "updatedAt": "2026-12-02T10:24:00.000Z",
}
```

- Element positions are the **centre in millimetres from the panel's top-left corner**, seen from outside the
  tent — directly usable by production.
- Assets are shared: one uploaded logo can appear on several panels. `src` is a light preview used for
  rendering; `originalUrl` is the untouched upload that production prints from.
- Drafts autosave to IndexedDB. **Save & share** stores an immutable snapshot through the API and returns a
  link (`?design=<id>`); opening it continues on a fresh copy, so shared links and orders never change.

## Pricing

Prices come from the pricing API; the UI never computes or hard-codes an amount.

- The client sends **what** was chosen — active options, quantity and, per panel, how many images and texts
  it carries (`src/services/api/pricingRequest.ts`). Moving or recolouring an element does not change the
  request, so it does not trigger a request.
- Requests are debounced (250 ms), the previous one is aborted, and the last good quote stays on screen while
  a new one loads.
- The quote (`src/services/api/contracts.ts`) contains the price lines, the totals, **option deltas** (the
  "+$40" hints next to each choice), a **rate card** for the design tools and the **cart lines** to send to
  Shopify — so the backend alone decides how a configuration is sold.

Rules of the mock pricing service (`src/services/mock-server/pricingEngine.ts`, pure and unit-tested):

| Rule                                   | Example                                               |
| -------------------------------------- | ----------------------------------------------------- |
| Variant price by size × frame × finish | 8×8 with silver frame $699; canopy only $459          |
| Option surcharge                       | Rush production +$99 per tent                         |
| Artwork fee per printed panel          | Peak +$30, valance +$20                               |
| Elements beyond the first on a panel   | +$5 each                                              |
| Accessories                            | Per tent: roller bag $79, sandbags $49, stake kit $19 |
| Volume discount on configured tents    | 2+ → 5 %, 5+ → 10 %, 10+ → 15 %                       |

Quotes expire after 30 minutes; add-to-cart always fetches a fresh one.

## Shopify integration

```mermaid
sequenceDiagram
  participant C as Configurator (iframe)
  participant API as Pricing / CRM API
  participant H as Storefront page (embed.js)
  participant S as Shopify
  C->>API: POST /pricing/quote — fresh, authoritative price
  C->>API: POST /configurations — immutable snapshot id + share link
  C->>C: build the production PDF
  C->>API: POST /production-documents — PDF URL
  C->>H: postMessage add-to-cart (validated, origin-checked)
  H->>S: POST /cart/add.js — same origin as the shop
  S-->>H: cart
  H-->>C: cart-result
```

**How a dynamic price reaches a Shopify cart.** Shopify charges the price of a variant, so the quote is
expressed as cart lines the backend chooses:

| Cart line                            | Quantity                  | Price         |
| ------------------------------------ | ------------------------- | ------------- |
| Tent variant (size × frame × finish) | tents                     | variant price |
| "Custom print fee" variant           | (surcharges ÷ $1) × tents | $1.00         |
| Accessory variants                   | tents                     | their price   |

The volume discount is a Shopify automatic discount on the tent products, mirrored in the quote. This works
on every Shopify plan. With Shopify Functions available, a **Cart Transform** could set the configured price on
a single line instead; for B2B or quoted orders, a **Draft Order** created by the backend is the alternative.
The `cartLines` contract stays the same in all three cases.

**Line item properties** link the order to everything production needs (keys starting with `_` are hidden
from the customer by Shopify):

| Property                                                | Example                                          |
| ------------------------------------------------------- | ------------------------------------------------ |
| `Tent size`, `Frame`, `Frame finish`, `Production time` | `8 × 8 ft`, `Aluminium hex frame`, …             |
| `Design`                                                | `5 of 8 panels customized (2 logos, 4 texts)`    |
| `Design link`                                           | link that reopens the saved design               |
| `_configuration_id`                                     | immutable snapshot id of the configuration       |
| `_quote_id`, `_quoted_unit_price`                       | the quote the price came from                    |
| `_production_pdf`                                       | URL of the production PDF                        |
| `_line_role`                                            | `customization-fee` / `addon` on the extra lines |

An `orders/create` webhook on the backend can then fetch the snapshot and the PDF by id and attach them to
the order (and to the CRM).

**Adapters** (`src/services/commerce/adapters`): `shopify-ajax` when the configurator is served on the shop's
domain (theme app extension or app proxy), `embed-bridge` inside an iframe (the host page performs the
same-origin `/cart/add.js` call), and a `mock` demo cart that shows the exact payload.

## Production PDF

Generated in the browser with jsPDF (loaded only when needed) from the same renderer as the editor:

1. **Cover** — configuration id, quote id, date, share link, product shots rendered from the 3D viewer,
   selections and the price summary.
2. **Print layout** — all eight panels with printed sizes (inches and centimetres) and colours.
3. **One proof per printed panel** — the artwork clipped to the panel shape with its dimensions, and a table of
   every element: content, font or image resolution (effective DPI), colour, size, position from the panel's
   top-left corner, rotation and opacity.
4. **Appendix** — the configuration JSON.

At checkout the PDF is uploaded through the production-documents API and its URL is stored on the cart line
(`_production_pdf`); the review step also offers it as a download.

## Embedding

```html
<div data-canopy-configurator data-product="canopy-tent"></div>
<script src="https://<configurator-host>/embed.js" async></script>
```

`embed.js` creates the iframe and speaks a small, versioned postMessage protocol
(`src/services/embed/protocol.ts`, `canopy-configurator/1`):

| Message         | Direction     | Purpose                                                     |
| --------------- | ------------- | ----------------------------------------------------------- |
| `ready`         | iframe → host | The configurator has loaded.                                |
| `resize`        | iframe → host | Content height, so the iframe never shows a scrollbar.      |
| `price-changed` | iframe → host | Lets the theme show the live price.                         |
| `add-to-cart`   | iframe → host | The cart request and the ready-to-send `/cart/add.js` body. |
| `init`          | host → iframe | Locale and currency of the storefront.                      |
| `cart-result`   | host → iframe | Outcome of the add-to-cart call.                            |

Both sides validate every message with a schema and check `event.origin` and `event.source`. The iframe only
talks to the `parentOrigin` it was given, optionally restricted by `VITE_ALLOWED_PARENT_ORIGINS`; deployments
send `Content-Security-Policy: frame-ancestors` (see `vercel.json` / `public/_headers`) — restrict it to the
shop's domains in production.

## Performance

- **Models 31.9 MB → 7.1 MB** (WebP textures, unused attributes removed, geometry untouched); the other sizes
  are preloaded when the browser is idle, so switching size is instant.
- **Render on demand** — the 3D canvas only renders when something changed; texture updates are coalesced to
  one per animation frame and done outside React.
- **Narrow subscriptions** — components select the smallest slice of the store they need; drags update the
  store transiently and commit one history entry at the end.
- **Pricing** requests only when a billable input changes, debounced and abortable.
- **Code splitting** — three.js, React Three Fiber, Konva and React are separate long-cacheable chunks; jsPDF
  and the mock backend are loaded on demand.
- **Uploads** are rendered from a downscaled preview (≤ 2048 px) while the original goes to the uploads API.

## Adding another product

1. Export the model as GLB with one material for the printable fabric and clean UV islands per panel.
2. `npm run models:optimize -- <dir>` and `npm run models:extract -- <model.glb> --out src/products/<id>/print-zones`
   (adjust the panel classification in `extract-print-zones.ts` if the product's panels are not peaks and
   valances).
3. Write `src/products/<id>/product.ts`: steps, options (with `effects` such as the model to show), sections
   mapped to the generated zones, section groups, design rules and an optional starter design.
4. Register it in `src/products/index.ts` and add its catalog to the pricing service.

The editor, viewer, pricing, cart, PDF and embedding work unchanged; open `/?product=<id>`.

## Quality

- **TypeScript strict** everywhere, ESLint, Prettier; CI runs lint, tests and the production build
  (`.github/workflows/ci.yml`).
- **714 unit tests** (Vitest, 40 files) for geometry, configuration, store and undo history, pricing engine,
  API client and mock routes, checkout flow, commerce adapters and cart payload, embed protocol and bridge,
  uploads, editor interaction and view maths.
- **No-deformation proof** (`src/products/canopy-tent/printZones.test.ts`), run on the real triangles of all
  three GLBs, for each of the eight panels: the design → 3D surface mapping is a similarity at print scale (no
  stretch, no shear, real-world size), local distortion stays within the mesh's own UV tolerance, artwork is
  upright (x runs right, y runs down as seen from outside) and never mirrored, the print zone covers the
  panel's whole surface, and the safe area is a proper inset of the printable shape.
- **Visual check** (`npm run verify:visual`): labels each panel with its name and photographs every size from
  four sides.

## Decisions, trade-offs and next steps

| Decision                                                | Why                                                                                     | Trade-off                                                                                                                 |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Print zones generated offline from the GLB's UV islands | Exact, undistorted mapping; re-run when the model changes                               | Panel classification is product-specific code                                                                             |
| Millimetre design space at real panel proportions       | Production-ready numbers; cancels UV stretch                                            | Editor and atlas need an affine map per panel                                                                             |
| One shared 2D renderer (canvas) for editor, 3D and PDF  | Pixel parity between what is edited, previewed and printed                              | Text is rasterized in the PDF proof (originals are linked for print)                                                      |
| zustand vanilla store with explicit history             | Works inside and outside React (Three/Konva loops), testable, one undo step per gesture | History stores whole snapshots (cheap at this size, structurally shared)                                                  |
| Pricing only on the server, quote includes cart lines   | Prices never live in the UI; Shopify representation decided by the backend              | Needs a round trip per billable change (debounced)                                                                        |
| $1 fee variant for customization in Shopify             | Works on every plan with the Ajax Cart API                                              | Cart shows a fee line and theme item counts include its units; Cart Transform or Draft Orders are cleaner where available |
| iframe + postMessage for embedding                      | Isolated from the theme's CSS/JS; one deployment for many shops                         | Cart calls go through the host page script                                                                                |
| Immutable configuration snapshots for share and cart    | Orders and links always show what was ordered                                           | One stored snapshot per save                                                                                              |

**Next steps for production:** replace the mock backend with the real pricing/CRM service (same contracts,
`VITE_API_MODE=live`), upload originals to object storage, attach the snapshot and PDF to the order with an
`orders/create` webhook, restrict `frame-ancestors` and `VITE_ALLOWED_PARENT_ORIGINS` to the shop domains, and
add end-to-end tests for the checkout path.
