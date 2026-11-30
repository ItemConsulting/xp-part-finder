import { type FrameElement, session, type TurboBeforeFetchRequestEvent } from "@hotwired/turbo";
import "./move-aria-current-on-visit";
import "./panel-resize-handle";

/*
 * The Part finder runs inside Content Studio's page. Turbo Drive would take over all links and forms in Content
 * Studio, and its browser history, so it is turned off. Turbo Frames still work: links inside a frame load the next
 * page into that frame.
 */
session.drive = false;

const WIDGET_SELECTOR = "widget#part-finder-widget";
const PLACEHOLDER_SELECTOR = "[data-part-finder-src]";
const FRAME_ID = "part-finder";
const FRAME_SELECTOR = `turbo-frame#${FRAME_ID}`;

type ColorScheme = "light" | "dark";

/**
 * Content Studio removes custom elements (such as <turbo-frame>) from the widget's HTML, so the widget renders a
 * placeholder, which is replaced with a Turbo Frame here. The frame loads the Part finder from the placeholder's URL.
 */
function replaceWithTurboFrame(placeholder: HTMLElement): void {
  const src = placeholder.dataset.partFinderSrc ?? "";
  const frame = document.createElement("turbo-frame");

  frame.id = FRAME_ID;
  frame.className = placeholder.className;
  frame.dataset.colorScheme = getContentStudioColorScheme();
  frame.dataset.partFinderSrc = src;
  frame.dataset.project = getSelectedProject();
  frame.setAttribute("src", src);
  placeholder.replaceWith(frame);
}

function containsPlaceholder(node: Node): boolean {
  return node instanceof Element && (node.matches(PLACEHOLDER_SELECTOR) || !!node.querySelector(PLACEHOLDER_SELECTOR));
}

/**
 * Content Studio (6.1) fetches and inserts the widget twice, when the page is opened on the widget's URL. It only
 * controls the last one (shows and hides it), so the older ones are removed.
 */
function removeOlderWidgets(): void {
  Array.from(document.querySelectorAll(WIDGET_SELECTOR))
    .slice(0, -1)
    .forEach((widget) => {
      widget.remove();
    });
}

function initWidgets(): void {
  removeOlderWidgets();
  document.querySelectorAll<HTMLElement>(PLACEHOLDER_SELECTOR).forEach(replaceWithTurboFrame);
}

function getFrames(): FrameElement[] {
  return Array.from(document.querySelectorAll<FrameElement>(FRAME_SELECTOR));
}

/**
 * Content Studio shows dark mode with the class "dark" on <html>. Designsystemet uses "data-color-scheme".
 */
function getContentStudioColorScheme(): ColorScheme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function updateColorScheme(): void {
  const colorScheme = getContentStudioColorScheme();

  getFrames().forEach((frame) => {
    frame.dataset.colorScheme = colorScheme;
  });
}

/**
 * Returns the project that is selected in Content Studio. Content Studio keeps it first in the hash of the URL, e.g.
 * "#/my-project/widget/partfinder/part-finder".
 */
function getSelectedProject(): string {
  return decodeURIComponent(window.location.hash.replace(/^#\/?/, "").split("/")[0]);
}

/**
 * The Part finder only shows the selected project, so every request from its Turbo Frames gets the "project" parameter
 */
function addProjectToRequest(event: TurboBeforeFetchRequestEvent): void {
  if (event.target instanceof Element && event.target.closest(WIDGET_SELECTOR)) {
    event.detail.url.searchParams.set("project", getSelectedProject());
  }
}

/**
 * Starts the Part finder over when another project is selected in Content Studio (which changes the hash), since the
 * components that are used can be different
 */
function reloadOnProjectChange(): void {
  const project = getSelectedProject();

  getFrames()
    .filter((frame) => frame.dataset.project !== project)
    .forEach((frame) => {
      const src = frame.dataset.partFinderSrc ?? "";
      frame.dataset.project = project;

      if (frame.getAttribute("src") === src) {
        void frame.reload();
      } else {
        frame.setAttribute("src", src);
      }
    });
}

document.addEventListener("turbo:before-fetch-request", addProjectToRequest);
window.addEventListener("hashchange", reloadOnProjectChange);

initWidgets();

// Content Studio can insert the widget again after this module has run
new MutationObserver((mutations) => {
  if (mutations.some((mutation) => Array.from(mutation.addedNodes).some(containsPlaceholder))) {
    initWidgets();
  }
}).observe(document.body, { childList: true, subtree: true });

new MutationObserver(updateColorScheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["class"],
});
