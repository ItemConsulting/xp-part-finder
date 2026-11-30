[#-- @ftlvariable name="locale" type="String" --]
[#-- @ftlvariable name="filters" type="java.util.ArrayList" --]
[#-- @ftlvariable name="itemLists" type="java.util.ArrayList" --]
[#-- @ftlvariable name="currentItemKey" type="String" --]
[#-- @ftlvariable name="currentItemType" type="String" --]
[#-- @ftlvariable name="currentItem" type="Object" --]
[#import "../../views/navigation/navigation.ftlh" as Navigation]

[#-- Rendered into the Turbo Frame that part-finder-widget.ts creates in Content Studio --]
<turbo-frame id="part-finder">
  <div class="part-finder" lang="${locale}">
    <div class="layout--header">
      [#include "../../views/header/header.ftlh"]
    </div>

    <div class="layout--nav" id="part-finder-nav">
      [@Navigation.render itemLists=itemLists currentItemKey=currentItemKey currentItemType=currentItemType!"" /]
    </div>

    [#-- Makes the navigation resizable, like the panels in Content Studio (see panel-resize-handle.ts) --]
    <panel-resize-handle
      class="layout--resize-handle"
      aria-controls="part-finder-nav"
      aria-label="${portal.localize("part-finder.resize-navigation", locale, [])}"
      property="--part-finder--nav-width"
      storage-key="part-finder:nav-width"
      min="240"
      max="640"
      min-rest="400"></panel-resize-handle>

    <div class="layout--content">
      [#if currentItem?has_content]
        [#include "../../views/component-view/component-view.ftlh"]
      [/#if]
    </div>
  </div>
</turbo-frame>
