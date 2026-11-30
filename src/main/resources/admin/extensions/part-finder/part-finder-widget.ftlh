[#-- @ftlvariable name="staticUrl" type="String" --]
[#-- @ftlvariable name="partFinderUrl" type="String" --]

[#--
  Content Studio inserts the contents of <widget> into its own page, after removing elements that it does not allow,
  such as <turbo-frame>. It moves the <link> and <script> elements into <head> while the widget is shown.
  part-finder-widget.ts (built to part-finder-widget.mjs) replaces the placeholder <div> with a Turbo Frame, which
  loads the Part finder from "data-part-finder-src".

  The element around the widget has no height, so the widget fills the window below Content Studio's app bar (60px),
  like Content Studio's own apps. Then the navigation and the content view scroll, instead of Content Studio.
--]
<widget id="part-finder-widget" style="display: block; height: calc(100dvh - 60px);">
  <link rel="stylesheet" href="${staticUrl}/styles/main.min.css" />
  <script type="module" src="${staticUrl}/scripts/part-finder-widget.mjs"></script>

  <div class="part-finder-widget" data-part-finder-src="${partFinderUrl}"></div>
</widget>
