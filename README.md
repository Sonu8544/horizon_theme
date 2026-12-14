# Product Carousel – Shopify Developer assessment (Chalhoub Group)

A customizable product carousel section for the Shopify **Horizon** theme, with an AJAX
"Add to cart" modal, matching the reference recording in
[chalhoub-engineering/shopify-developer](https://github.com/chalhoub-engineering/shopify-developer).

- **Store:** https://sonukumar-com.myshopify.com (storefront password: `sonukumar`)
- **Live theme:** `horizon_theme/test-guide`, synced from the `test-guide` branch of this repo
- **Repository:** public, so it can be cloned and read without an invite
- **Theme:** Horizon 4.5.0 + the files listed below

## Reviewer access

| What you want to check | Access needed | How |
|---|---|---|
| Storefront: carousel, add to cart, modal, cart bubble, responsive, CLS | Storefront password only | Open https://sonukumar-com.myshopify.com and enter `sonukumar` |
| Theme editor: change title / collection, move the section between templates | Staff account on the store | Send your email to the author; you get an invite from Shopify (Settings → Users → Add staff, permission **Online Store → Themes**) |
| Code and history | None | Browse or clone this repository |
| Run it on your own store | Your own dev store + Shopify CLI | See [How to run](#how-to-run) |

## Branches

| Branch | Purpose |
|---|---|
| `test-guide` | **Default branch**: all steps merged, plus the step-by-step test guide and reviewer access. The live theme `horizon_theme/test-guide` syncs from it |
| `step-1/carousel-section` | Section, schema and product card |
| `step-2/slider-and-cart-js` | Arrows, mobile dots and AJAX add to cart |
| `step-3/add-to-cart-modal` | Added-to-cart modal, cart count and total, header bubble |
| `step-4/readme` | README: approach, assumptions, challenges |

## How to run

Requirements: [Shopify CLI](https://shopify.dev/docs/api/shopify-cli) 3.x or newer and a Shopify (Partner development) store.

```bash
shopify theme dev --store <your-store>.myshopify.com      # local preview with hot reload
shopify theme check                                        # lint (0 offenses expected)
shopify theme push --store <your-store>.myshopify.com --unpublished   # upload as a new theme
```

Then in the theme editor: **Add section → Product carousel**, pick a collection and set the heading.

## How to test (step by step)

Open https://sonukumar-com.myshopify.com and enter the store password **`sonukumar`**. The home page shows
only the header, the **New Arrivals** carousel and the footer. Start with an empty cart: the
cart icon in the header has no number.

### Test products (collection "New Arrivals", handle `new-arrivals`)

| Product | What it tests | Expected button |
|---|---|---|
| Beanie, Frontpack, Canvas Sneakers, Soft Cotton Hoodie – Clay / Ocean | Single variant, in stock | ADD TO CART |
| Half Zip, Men's T-shirt, Women's Crewneck | Several variants | SELECT OPTIONS |
| Sweatpants | Several variants with different prices | SELECT OPTIONS, price "From Rs. 1,599.00" |
| Puffer Jacket | Sold out | SOLD OUT (disabled) |
| Leggings (only 2 in stock) | Stock limit error | ADD TO CART, error on the 3rd add |
| Soft Cotton Hoodie in Violet – Relaxed Fit… | Very long title | Title cut to 2 lines with "…" |

The collection has 13 products and the section shows 12 (setting "Products to show").

### 1. Theme editor: title and collection

Needs a staff account (see [Reviewer access](#reviewer-access)).

1. Admin → **Online Store → Themes → Customize** on `horizon_theme/test-guide`.
2. Click the **Product carousel** section on the home page.
3. Change **Heading** (for example "Best sellers"): the preview updates.
4. Change **Collection** to another collection: other products appear.
5. Also available: products to show, "View all" button, columns (desktop / mobile),
   image ratio, colors and padding.

### 2. Move between templates and pages

1. In the editor, open a product page (top dropdown → **Products → Default product**).
2. **Add section → Product carousel**, pick a collection.
3. Drag the section up or down. It also works on collection, page and cart templates.
4. Two carousels can be on the same page; they work independently.

### 3. Responsive layout, arrows and dots

| Screen | Cards visible | Arrows | Dots |
|---|---|---|---|
| Desktop (≥ 990px) | 4 + a peek of the next | Yes | No |
| Tablet (750–989px) | 3 + peek | Yes | No |
| Mobile (< 750px) | 1 + peek | Yes | Yes |

1. Desktop: the **‹** arrow is faded at the start. Click **›**: the carousel moves one card.
2. Keep clicking **›** until the last card: **›** becomes faded and stops.
3. Mobile (browser dev tools, 375px): dots are visible. Tap a dot: that card is shown and
   its dot turns black. Swipe also works.
4. All cards have the same height; prices and buttons line up.

### 4. Add to cart → modal

1. Click **ADD TO CART** on **Beanie**. The page does not reload; a modal opens with:
   - the product image, "You have added Beanie to your shopping cart!", **Rs. 799.00**
   - **Cart: 1 item** and **Total: Rs. 799.00**
   - **CONTINUE SHOPPING** (black) and **GO TO CART** (gold)
2. The page behind the modal cannot scroll.
3. The cart icon in the header now shows **1**, without a page reload.
4. Click **CONTINUE SHOPPING**: the modal closes and focus goes back to the Beanie button.
5. Add **Frontpack**: the modal shows **Cart: 2 items**, **Total: Rs. 2,598.00**, and the
   header shows **2**.
6. The modal also closes with **Esc**, the **×** button or a click outside it.
7. Open it again and click **GO TO CART**: the cart page lists both products.

### 5. Products with several variants

1. Click **SELECT OPTIONS** on **Half Zip**: the product page opens, with the size picker.
2. No modal opens and nothing is added to the cart.

### 6. Sold out and stock limit

1. **Puffer Jacket** shows a disabled **SOLD OUT** button.
2. Click **ADD TO CART** on **Leggings** 3 times. The 3rd time no modal opens; a red message
   under the button says "The maximum quantity of this item is already in your cart."

### 7. No layout shift (CLS)

1. Chrome dev tools → **Lighthouse** (or **Performance** with "Web Vitals") on the home page.
2. The carousel causes no layout shift: cards, arrows and dots are in place before JS loads.

### 8. Keyboard

1. Press **Tab** through the carousel: arrows, titles and buttons get a visible focus ring.
2. Press **Enter** on ADD TO CART: the modal opens with focus on CONTINUE SHOPPING.
   **Tab** stays inside the modal, and **Esc** closes it.

To clear the cart between tests, open `/cart/clear` in the browser.

## What was built

| Requirement | How |
|---|---|
| Title and collection editable in the theme editor | `heading` and `collection` settings, plus products count, "View all", columns, image ratio, colors, spacing |
| Can move between templates and pages | No `enabled_on` / `disabled_on`, so it can be added to any JSON template (home, product, collection, page…) |
| Responsive | CSS grid: desktop 2–6 cards (default 4), tablet up to 3, mobile 1 or 2, with a peek of the next card |
| Arrows on mobile and desktop | Round buttons centred in the side gutter (readable over the peeking card), disabled at the start / end, hidden if everything fits |
| Dots on mobile only | Rendered on the server, `display: none` from 750px |
| Add to cart → modal | Image, title, price, **cart count** and **cart total**, "Continue shopping" and "Go to cart" |
| Multiple variants → "Select options" | `product.variants.size > 1` renders a link to the product page |
| Header cart bubble updates | Horizon's own event contract (see below) |
| No layout shift (CLS) | All cards are server-rendered and the layout is pure CSS (details below) |

### Files

```
sections/product-carousel.liquid      section markup + schema
snippets/product-carousel-card.liquid product card (button rules)
snippets/cart-added-modal.liquid      shared <dialog>, rendered once in layout/theme.liquid
snippets/cart-added-summary.liquid    cart count + total (Liquid money format)
sections/cart-added-summary.liquid    same, for the Section Rendering API only (no preset)
assets/product-carousel.js            <product-carousel> + <cart-added-modal> custom elements
assets/product-carousel.css           section + modal styles
layout/theme.liquid                   +1 render of the modal
locales/en.default(.schema).json      all strings translatable (`product_carousel.*`)
.theme-check.yml                      lint config
```

## Approach and decisions

**Native scroll-snap instead of a slider library.** The track is a CSS grid with
`grid-auto-flow: column` and `scroll-snap-type: x mandatory`. Touch swipe, momentum,
trackpad and keyboard scrolling come from the browser. A small custom element
(~150 lines, no dependencies) only moves the scroll position for arrows and dots and keeps
their state in sync (`ResizeObserver` + a `requestAnimationFrame`-throttled scroll listener).
Swiper/Slick were rejected: 40 KB+ of JS, and they rewrite the DOM on init, which is
exactly what causes layout shift.

**Cart sync follows Horizon's contract, not a custom hack.** Horizon's header bubble
(`<cart-icon>`) and cart drawer listen for the Shopify standard `CartLinesUpdateEvent`
(`@shopify/events`). The carousel dispatches that event with a deferred promise, posts to
`/cart/add.js`, then resolves the promise with the fresh `/cart.js`. The bubble, the drawer
and any other listener update the same way as with Horizon's own product form.

**One request for the modal numbers.** The add request also asks for
`sections=cart-added-summary` (Section Rendering API). Shopify returns the cart count and
total already formatted by Liquid's `money` filter, so the 3-decimal KWD format and
multi-currency are always correct without money formatting in JS. The cart drawer's
section ids are added to the same request, so the drawer re-renders without an extra call.

**One modal per page.** The `<dialog>` lives in `layout/theme.liquid`, so two carousels on
one page share it.

**Progressive enhancement.** Each "Add to cart" is a real `<form action="/cart/add">`.
Without JS it still adds to the cart, and the carousel can still be scrolled.

## CLS strategy

- Every card is rendered by Liquid. JS never creates or moves cards.
- The layout before JS equals the layout after JS (pure CSS grid). JS only toggles
  `disabled` / `hidden` / `aria-current`.
- The image box has a fixed `aspect-ratio`; `image_tag` outputs `width`/`height`, `srcset` and `sizes`.
- Titles are clamped to 2 lines; the button is pushed to the bottom, so all cards have the same height.
- Arrow and dot space is reserved. "Everything fits" uses `visibility: hidden`, not `display: none`.
- Images in the first 3 sections of a page load eagerly, the others lazily.
- Measured with a `PerformanceObserver` (`layout-shift`, buffered): **CLS 0** on load.

## Accessibility

- Carousel: `role="region"` + `aria-roledescription="carousel"`, labelled by the heading; each slide is
  `role="group"` with "3 of 12"; arrows and dots are real `<button>`s with labels and `aria-controls`;
  the active dot has `aria-current`.
- Modal: native `<dialog>` + `showModal()` (background inert, focus kept inside, **Esc** closes),
  `aria-labelledby` / `aria-describedby`, focus goes to "Continue shopping", and on close focus
  **returns to the button that opened it**. Backdrop click and the × button also close it.
- Errors (sold out, quantity limit) are shown under the button in a `role="alert"` region.
- `prefers-reduced-motion`: no smooth scroll, no modal animation. RTL: logical properties and flipped arrows.
- Screen-reader text adds the product name to "Add to cart" / "Select options".

## Assumptions

- The README asks for "a separate branch per STEP", but no steps are numbered; the work was
  organised by feature (section → slider → cart modal → bubble → CLS → docs).
- The recording's modal has no price, count or total; the written requirements ask for them,
  so they were added in the same visual style.
- The recording only shows desktop; the mobile layout (1 card + peek, dots) is my design.
- "Go to cart" uses dark text on the gold button (the recording uses white) to meet WCAG AA contrast.
- No infinite loop: it needs cloned slides, which confuse screen readers and keyboard users.
- If the store enables **Theme settings → Cart → Auto-open cart drawer**, the drawer opens too.
  It is off by default; the modal is the add-to-cart feedback for this section.
- New strings are in English only (`en.default`); Shopify falls back to it for other locales,
  so `MatchingTranslations` is disabled in `.theme-check.yml`.

## Challenges

- **Last cards not reachable.** Card widths are fractional, so the last snap point ended up 2px past the maximum scroll and "next" got stuck one card early. Arrows now scroll to positions measured from the real layout (capped at the end), the last slide also snaps to the end, and fast repeated clicks count from the target card.
- **Scroll lock in Horizon.** Horizon scrolls the page inside `.page-wrapper` (`html` is always `overflow: hidden`), so the modal locks scroll with a class that covers `html`, `body` and `.page-wrapper`.
- **Horizon section background.** Horizon resets `.shopify-section :is(.section) { background: transparent }` (3 classes), which hid the grey background on the live store. The carousel background selector now matches that weight.
- **Hidden text leaking out of the scroller.** Screen-reader-only spans (`position: absolute`)
  inside off-screen slides made the whole page scroll sideways. Fixed with
  `position: relative` on each slide.
- **Focus after the request.** Focus must come back to the trigger button after the modal
  closes, so the button is never `disabled` during the request (that drops focus); `aria-busy`
  blocks double clicks instead.
- **Theme Check baseline.** Stock Horizon 4.5 uses the new `applicable_disclosures` filter,
  unknown to the CLI; those two untouched files are ignored in `.theme-check.yml`.

## Testing

| Area | Checks | Result |
|---|---|---|
| Layout | 375 / 768 / 1024 / 1440 px; peek, arrows, dots only below 750px | ✅ (local harness) |
| Slider | Arrow moves exactly one card; prev disabled at start, next at end; dot jumps to card; RTL | ✅ |
| Cart | Single variant → modal with image, title, price, count, total; bubble updates; 2nd add updates totals | ✅ (mocked cart API) |
| Errors | 422 (quantity limit) → message under the button, no modal, bubble re-synced | ✅ (mocked) |
| A11y | Focus to "Continue shopping", Esc closes, focus returns to trigger, page scroll locked while open | ✅ |
| CLS | `layout-shift` observer on load (harness and live store, 375px and 1024px) | ✅ 0 from the carousel (the only shift, 0.004, is Horizon's footer email section) |
| Lint | `shopify theme check` | ✅ 0 offenses |
| Live store (sonukumar-com, published `horizon_theme/test-guide`) | "New Arrivals" collection with 13 test products: single variant → modal + bubble; multi-variant → Select options; sold out; 3rd add of a 2-in-stock item → "maximum quantity" error; long title clamp | ✅ |
| Still to check | Theme editor drag / move between templates, two carousels on one page, real iOS Safari / Android Chrome, Lighthouse on the store | ⏳ |

## What I would do next

- Playwright tests against the dev store (add to cart, modal focus, CLS budget).
- Optional quantity selector and a variant picker inside the modal instead of "Select options".
- Arabic (`ar.json`) strings and an RTL visual pass on a real Arabic storefront.
