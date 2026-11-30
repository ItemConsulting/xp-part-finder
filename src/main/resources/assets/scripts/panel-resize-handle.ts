const KEYBOARD_STEP = 16;

/**
 * A handle between two panels that resizes the panel before it by dragging, or with the arrow keys, like the panels in
 * Content Studio. The width is stored in localStorage, so it is kept between visits.
 *
 * Attributes:
 * - "aria-controls": id of the panel that is resized
 * - "property": CSS custom property for the width of the panel, set on the parent element (the grid of the layout)
 * - "storage-key": key in localStorage for the width
 * - "min" / "max": the smallest and largest width, in pixels. The panel can also not get so wide that the space left
 *   is smaller than "min-rest".
 *
 * @example
 * <panel-resize-handle aria-controls="nav" aria-label="Resize" property="--nav-width" storage-key="nav-width"
 *   min="240" max="640" min-rest="400"></panel-resize-handle>
 */
class PanelResizeHandle extends HTMLElement {
  connectedCallback(): void {
    this.setAttribute("role", "separator");
    this.setAttribute("aria-orientation", "vertical");
    this.setAttribute("tabindex", "0");
    this.setAttribute("aria-valuemin", String(this.min));

    this.addEventListener("pointerdown", this.onPointerDown);
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("dblclick", this.onDoubleClick);

    this.setWidth(this.readStoredWidth() ?? this.panelWidth, false);
  }

  disconnectedCallback(): void {
    this.removeEventListener("pointerdown", this.onPointerDown);
    this.removeEventListener("keydown", this.onKeyDown);
    this.removeEventListener("dblclick", this.onDoubleClick);
  }

  get panel(): HTMLElement | null {
    return this.ownerDocument.getElementById(this.getAttribute("aria-controls") ?? "");
  }

  /**
   * The width of the panel, as it is laid out now
   */
  get panelWidth(): number {
    return this.panel?.getBoundingClientRect().width ?? this.min;
  }

  get property(): string {
    return this.getAttribute("property") ?? "";
  }

  get storageKey(): string {
    return this.getAttribute("storage-key") ?? "";
  }

  get min(): number {
    return Number(this.getAttribute("min") ?? 0);
  }

  /**
   * The largest width, limited so the space after the panel is at least "min-rest" wide
   */
  get max(): number {
    const max = Number(this.getAttribute("max") ?? Number.POSITIVE_INFINITY);
    const container = this.parentElement?.getBoundingClientRect();
    const panelLeft = this.panel?.getBoundingClientRect().left ?? 0;
    const maxByRest = container
      ? container.right - panelLeft - Number(this.getAttribute("min-rest") ?? 0)
      : Number.POSITIVE_INFINITY;

    return Math.max(this.min, Math.min(max, maxByRest));
  }

  get width(): number {
    return Number(this.getAttribute("aria-valuenow") ?? this.min);
  }

  setWidth(width: number, store = true): void {
    const clamped = Math.round(Math.min(Math.max(width, this.min), this.max));

    this.parentElement?.style.setProperty(this.property, `${clamped}px`);
    this.setAttribute("aria-valuenow", String(clamped));
    this.setAttribute("aria-valuemax", String(Math.round(this.max)));

    if (store) {
      this.storeWidth(clamped);
    }
  }

  onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    this.focus();
    this.setPointerCapture(event.pointerId);
    this.toggleAttribute("data-dragging", true);

    const panelLeft = this.panel?.getBoundingClientRect().left ?? 0;

    const onPointerMove = (moveEvent: PointerEvent): void => {
      this.setWidth(moveEvent.clientX - panelLeft, false);
    };

    const onPointerUp = (): void => {
      this.removeAttribute("data-dragging");
      this.removeEventListener("pointermove", onPointerMove);
      this.removeEventListener("pointerup", onPointerUp);
      this.removeEventListener("pointercancel", onPointerUp);
      this.storeWidth(this.width);
    };

    this.addEventListener("pointermove", onPointerMove);
    this.addEventListener("pointerup", onPointerUp);
    this.addEventListener("pointercancel", onPointerUp);
  };

  onKeyDown = (event: KeyboardEvent): void => {
    const widths: Record<string, number> = {
      ArrowLeft: this.width - KEYBOARD_STEP,
      ArrowRight: this.width + KEYBOARD_STEP,
      Home: this.min,
      End: this.max,
    };
    const width = widths[event.key];

    if (width !== undefined) {
      event.preventDefault();
      this.setWidth(width);
    }
  };

  /**
   * Goes back to the width from the stylesheet
   */
  onDoubleClick = (): void => {
    this.parentElement?.style.removeProperty(this.property);
    this.removeStoredWidth();
    this.setWidth(this.panelWidth, false);
  };

  readStoredWidth(): number | undefined {
    try {
      const value = Number(localStorage.getItem(this.storageKey));
      return value > 0 ? value : undefined;
    } catch {
      return undefined;
    }
  }

  storeWidth(width: number): void {
    try {
      localStorage.setItem(this.storageKey, String(width));
    } catch {
      // The width is only kept until the page is reloaded
    }
  }

  removeStoredWidth(): void {
    try {
      localStorage.removeItem(this.storageKey);
    } catch {
      // Nothing is stored
    }
  }
}

if (!window.customElements.get("panel-resize-handle")) {
  window.customElements.define("panel-resize-handle", PanelResizeHandle);
}

declare global {
  interface HTMLElementTagNameMap {
    "panel-resize-handle": PanelResizeHandle;
  }
}

// Makes this file a module, which `declare global` requires
export {};
