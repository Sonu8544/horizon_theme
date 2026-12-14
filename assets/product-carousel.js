/**
 * Product carousel + "added to cart" modal.
 *
 * - <product-carousel>: arrows, mobile dots and AJAX add to cart for one section.
 *   Scrolling is native (CSS scroll-snap); JS only moves the scroll position and
 *   keeps arrows / dots in sync. Without JS the carousel still scrolls and the
 *   "Add to cart" forms still post to /cart/add.
 * - <cart-added-modal>: one shared native <dialog> rendered in layout/theme.liquid.
 *
 * Cart sync follows Horizon's own contract: we dispatch the Shopify standard
 * `CartLinesUpdateEvent` with a promise, and resolve it with the fresh cart.
 * Horizon's <cart-icon> (header bubble) and cart drawer listen to that event.
 */
import { CartLinesUpdateEvent, CartErrorEvent } from '@shopify/events';
import { fetchConfig } from '@theme/utilities';

const SUMMARY_SECTION_ID = 'cart-added-summary';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * @param {string} message
 * @param {unknown} [cause]
 */
function cartError(message, cause) {
  const error = new Error(message);
  error.name = 'CartAddError';
  if (cause) error.cause = cause;
  return error;
}

/** @returns {Promise<any>} The AJAX cart (/cart.js). */
async function fetchCart() {
  const response = await fetch(`${Theme.routes.cart_url}.js`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Cart request failed (${response.status})`);
  return response.json();
}

/** @returns {Promise<string | null>} The summary section HTML, rendered after the add. */
async function fetchSummarySection() {
  try {
    const url = new URL(window.location.pathname, window.location.origin);
    url.searchParams.set('section_id', SUMMARY_SECTION_ID);
    const response = await fetch(url, { cache: 'no-store' });
    return response.ok ? response.text() : null;
  } catch {
    return null;
  }
}

class ProductCarousel extends HTMLElement {
  /** @type {AbortController | undefined} */
  #abort;
  /** @type {ResizeObserver | undefined} */
  #resizeObserver;
  #frame = 0;
  /** Slide an arrow / dot is scrolling to, so fast repeated clicks keep counting from it. */
  #pendingIndex = -1;

  connectedCallback() {
    this.track = /** @type {HTMLElement} */ (this.querySelector('[data-carousel-track]'));
    this.prevButton = /** @type {HTMLButtonElement} */ (this.querySelector('[data-carousel-prev]'));
    this.nextButton = /** @type {HTMLButtonElement} */ (this.querySelector('[data-carousel-next]'));
    this.dots = /** @type {HTMLButtonElement[]} */ ([...this.querySelectorAll('[data-carousel-dot]')]);
    this.slides = /** @type {HTMLElement[]} */ ([...this.querySelectorAll('[data-carousel-slide]')]);
    if (!this.track) return;

    this.#abort = new AbortController();
    const { signal } = this.#abort;

    this.prevButton?.addEventListener('click', () => this.goBy(-1), { signal });
    this.nextButton?.addEventListener('click', () => this.goBy(1), { signal });
    this.dots.forEach((dot) => {
      dot.addEventListener('click', () => this.goTo(Number(dot.dataset.carouselDot)), { signal });
    });
    this.track.addEventListener('scroll', this.#scheduleUpdate, { passive: true, signal });
    // The user takes over (drag, wheel, touch): forget the arrow target.
    for (const type of ['pointerdown', 'wheel', 'touchstart']) {
      this.track.addEventListener(type, () => (this.#pendingIndex = -1), { passive: true, signal });
    }
    this.addEventListener('submit', this.#onSubmit, { signal });

    this.#resizeObserver = new ResizeObserver(this.#scheduleUpdate);
    this.#resizeObserver.observe(this.track);

    this.#update();
  }

  disconnectedCallback() {
    this.#abort?.abort();
    this.#resizeObserver?.disconnect();
    cancelAnimationFrame(this.#frame);
  }

  /* ---------------- Slider ---------------- */

  /** Sub-pixel tolerance: card widths are fractional, so positions are never exact. */
  static TOLERANCE = 4;

  /** -1 in right-to-left languages (scrollLeft goes negative), 1 otherwise. */
  get direction() {
    return getComputedStyle(this.track).direction === 'rtl' ? -1 : 1;
  }

  get maxScroll() {
    return Math.max(0, this.track.scrollWidth - this.track.clientWidth);
  }

  get scrollPosition() {
    return Math.abs(this.track.scrollLeft);
  }

  /**
   * Scroll position that brings each slide to the start, measured from the real
   * layout (works for fractional widths and RTL), capped at the end of the track.
   * @returns {number[]}
   */
  get slidePositions() {
    const first = this.slides[0]?.getBoundingClientRect();
    if (!first) return [0];
    const max = this.maxScroll;
    return this.slides.map((slide) => {
      const rect = slide.getBoundingClientRect();
      const offset = this.direction === 1 ? rect.left - first.left : first.right - rect.right;
      return Math.min(Math.max(0, offset), max);
    });
  }

  /** Index of the last slide that can still be scrolled to the start. */
  get lastIndex() {
    const positions = this.slidePositions;
    const index = positions.findIndex((position) => position >= this.maxScroll - ProductCarousel.TOLERANCE);
    return index === -1 ? positions.length - 1 : index;
  }

  get currentIndex() {
    const scroll = this.scrollPosition;
    if (scroll >= this.maxScroll - ProductCarousel.TOLERANCE) return this.lastIndex;
    let closest = 0;
    this.slidePositions.forEach((position, index, positions) => {
      if (Math.abs(position - scroll) < Math.abs(positions[closest] - scroll)) closest = index;
    });
    return closest;
  }

  /** @param {number} index */
  goTo(index) {
    const target = Math.max(0, Math.min(index, this.lastIndex));
    this.#pendingIndex = target;
    this.track.scrollTo({
      left: this.slidePositions[target] * this.direction,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }

  /** @param {number} delta Number of slides to move (negative = back). */
  goBy(delta) {
    const from = this.#pendingIndex >= 0 ? this.#pendingIndex : this.currentIndex;
    this.goTo(from + delta);
  }

  #scheduleUpdate = () => {
    cancelAnimationFrame(this.#frame);
    this.#frame = requestAnimationFrame(() => this.#update());
  };

  #update() {
    const scroll = this.scrollPosition;
    const maxScroll = this.maxScroll;
    const fits = maxScroll <= ProductCarousel.TOLERANCE;
    const atStart = scroll <= ProductCarousel.TOLERANCE;
    const atEnd = scroll >= maxScroll - ProductCarousel.TOLERANCE;
    const lastIndex = this.lastIndex;
    const current = this.currentIndex;

    // Arrived at the arrow / dot target: back to reading the real position.
    if (this.#pendingIndex >= 0 && Math.abs(this.slidePositions[this.#pendingIndex] - scroll) <= ProductCarousel.TOLERANCE) {
      this.#pendingIndex = -1;
    }

    this.toggleAttribute('data-fits', fits);
    if (this.prevButton) this.prevButton.disabled = fits || atStart;
    if (this.nextButton) this.nextButton.disabled = fits || atEnd;

    this.dots.forEach((dot, index) => {
      dot.hidden = index > lastIndex;
      if (index === current) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  /* ---------------- Add to cart ---------------- */

  /** @param {SubmitEvent} event */
  #onSubmit = (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches('[data-carousel-add-form]')) return;
    event.preventDefault();
    this.#addToCart(form);
  };

  /** @param {HTMLFormElement} form */
  async #addToCart(form) {
    const button = /** @type {HTMLButtonElement} */ (form.querySelector('button[type="submit"]'));
    const errorElement = /** @type {HTMLElement | null} */ (form.querySelector('[data-carousel-error]'));
    if (button.getAttribute('aria-busy') === 'true') return; // ignore double clicks

    button.setAttribute('aria-busy', 'true');
    if (errorElement) {
      errorElement.hidden = true;
      errorElement.textContent = '';
    }

    const formData = new FormData(form);
    const variantId = String(formData.get('id'));
    const quantity = Number(formData.get('quantity')) || 1;

    // Ask Shopify to render the modal summary (and any cart drawer / cart page
    // sections) in the same request: no extra round trip, no client-side money formatting.
    const sectionIds = new Set([SUMMARY_SECTION_ID]);
    document.querySelectorAll('cart-items-component[data-section-id]').forEach((element) => {
      if (element instanceof HTMLElement && element.dataset.sectionId) sectionIds.add(element.dataset.sectionId);
    });
    formData.append('sections', [...sectionIds].join(','));
    formData.append('sections_url', window.location.pathname);

    const deferred = CartLinesUpdateEvent.createPromise();
    form.dispatchEvent(
      new CartLinesUpdateEvent({
        action: 'add',
        context: 'product',
        lines: [{ merchandiseId: variantId, quantity }],
        promise: deferred.promise,
      })
    );

    try {
      const config = fetchConfig('javascript', { body: formData });
      const response = await fetch(Theme.routes.cart_add_url, {
        ...config,
        headers: { ...config.headers, Accept: 'application/json' },
      });
      const item = await response.json().catch(() => ({}));

      if (!response.ok || item.status) {
        throw cartError(item.description || item.message || 'Error', item);
      }

      const cart = await fetchCart();
      deferred.resolve({
        cart: CartLinesUpdateEvent.createCartFromAjaxResponse(cart),
        detail: {
          items: cart.items,
          source: 'product-carousel',
          sourceId: this.dataset.sectionId,
          itemCount: quantity,
          productId: String(item.product_id),
          sections: item.sections,
          didError: false,
        },
      });

      // Re-enable before opening the modal, so focus can come back to this button on close.
      button.removeAttribute('aria-busy');

      const modal = /** @type {CartAddedModal | null} */ (document.querySelector('cart-added-modal'));
      if (!modal) {
        window.location.assign(Theme.routes.cart_url);
        return;
      }

      modal.show({
        title: item.product_title || form.dataset.productTitle || '',
        price: form.dataset.productPrice || '',
        image: form.dataset.productImage || '',
        imageAlt: form.dataset.productImageAlt || '',
        summaryHtml: item.sections?.[SUMMARY_SECTION_ID] ?? (await fetchSummarySection()),
        trigger: button,
      });
    } catch (error) {
      const isCartError = error instanceof Error && error.name === 'CartAddError';
      if (!isCartError) console.error('[product-carousel] Add to cart failed', error);

      if (errorElement) {
        errorElement.textContent = isCartError ? error.message : errorElement.dataset.fallback || 'Error';
        errorElement.hidden = false;
      }

      form.dispatchEvent(
        new CartErrorEvent({
          error: isCartError ? error.message : 'Network error during add to cart',
          code: isCartError ? 'INVALID' : 'SERVICE_UNAVAILABLE',
        })
      );

      // Keep the header bubble honest: resolve with the real cart if we can get it.
      fetchCart()
        .then((cart) =>
          deferred.resolve({
            cart: CartLinesUpdateEvent.createCartFromAjaxResponse(cart),
            detail: { items: cart.items, source: 'product-carousel', itemCount: quantity, didError: true },
          })
        )
        .catch(deferred.reject);
    } finally {
      button.removeAttribute('aria-busy');
    }
  }
}

class CartAddedModal extends HTMLElement {
  /** @type {HTMLElement | null} */
  #trigger = null;

  connectedCallback() {
    this.dialog = /** @type {HTMLDialogElement} */ (this.querySelector('[data-cart-added-dialog]'));
    this.image = /** @type {HTMLImageElement} */ (this.querySelector('[data-cart-added-image]'));
    this.message = /** @type {HTMLElement} */ (this.querySelector('[data-cart-added-message]'));
    this.price = /** @type {HTMLElement} */ (this.querySelector('[data-cart-added-price]'));
    this.summary = /** @type {HTMLElement} */ (this.querySelector('[data-cart-added-summary]'));

    this.addEventListener('click', this.#onClick);
    this.dialog.addEventListener('close', this.#onClose);
  }

  disconnectedCallback() {
    this.removeEventListener('click', this.#onClick);
    this.dialog?.removeEventListener('close', this.#onClose);
  }

  /**
   * @param {{ title: string, price: string, image: string, imageAlt: string, summaryHtml: string | null, trigger: HTMLElement }} data
   */
  show({ title, price, image, imageAlt, summaryHtml, trigger }) {
    const template = this.dataset.messageTemplate || '[title]';
    this.message.textContent = template.replace('[title]', title);
    this.price.textContent = price;

    if (image) {
      this.image.src = image;
      this.image.alt = imageAlt;
      this.image.hidden = false;
    } else {
      this.image.hidden = true;
    }

    const freshSummary = summaryHtml
      ? new DOMParser().parseFromString(summaryHtml, 'text/html').querySelector('.cart-added-modal__summary')
      : null;
    if (freshSummary) this.summary.replaceChildren(freshSummary);

    this.#trigger = trigger;
    if (!this.dialog.open) {
      this.dialog.showModal();
      document.documentElement.classList.add('cart-added-modal-open');
    }
  }

  close() {
    if (this.dialog.open) this.dialog.close();
  }

  /** @param {MouseEvent} event */
  #onClick = (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    // A click on the <dialog> itself (not its content) is a click on the backdrop.
    if (target === this.dialog || target.closest('[data-cart-added-close]')) this.close();
  };

  #onClose = () => {
    document.documentElement.classList.remove('cart-added-modal-open');
    if (this.#trigger?.isConnected) this.#trigger.focus({ preventScroll: true });
    this.#trigger = null;
  };
}

if (!customElements.get('product-carousel')) customElements.define('product-carousel', ProductCarousel);
if (!customElements.get('cart-added-modal')) customElements.define('cart-added-modal', CartAddedModal);
