/**
 * Moves aria-current="page" to the link that was clicked, at once, before its Turbo Frame has loaded the response.
 * Turbo Drive is turned off (see part-finder-widget.ts), so there are no "turbo:click" or "turbo:visit" events.
 */
class MoveAriaCurrentOnVisit extends HTMLElement {
  connectedCallback(): void {
    this.addEventListener("click", this.onClick);
  }

  disconnectedCallback(): void {
    this.removeEventListener("click", this.onClick);
  }

  onClick = (event: MouseEvent): void => {
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    const opensElsewhere = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

    if (link && !opensElsewhere) {
      this.updateAriaCurrent(link);
    }
  };

  updateAriaCurrent(currentLink: Element): void {
    this.querySelectorAll("a[href]").forEach((link) => {
      if (link === currentLink) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }
}

if (!window.customElements.get("move-aria-current-on-visit")) {
  window.customElements.define("move-aria-current-on-visit", MoveAriaCurrentOnVisit);
}

declare global {
  interface HTMLElementTagNameMap {
    "move-aria-current-on-visit": MoveAriaCurrentOnVisit;
  }
}

// Makes this file a module, which `declare global` requires
export {};
