[#-- @ftlvariable name="locale" type="String" --]
[#-- @ftlvariable name="itemLists" type="java.util.ArrayList" --]
[#-- @ftlvariable name="itemList.title" type="String" --]
[#-- @ftlvariable name="itemList.items" type="String" --]
[#-- @ftlvariable name="item.url" type="String" --]
[#-- @ftlvariable name="item.docCount" type="Integer" --]
[#-- @ftlvariable name="item.key" type="String" --]
[#-- @ftlvariable name="item.displayName" type="String" --]
[#-- @ftlvariable name="item.iconUrl" type="String" --]
[#-- @ftlvariable name="item.iconColorable" type="Boolean" --]
[#-- @ftlvariable name="item.type" type="String" --]
[#-- @ftlvariable name="item.warningKey" type="String" --]

[#macro render itemLists currentItemKey="" currentItemType=""]
  <move-aria-current-on-visit class="navigation">
    [#list itemLists as itemList]
      [#local labelId=itemList.title?lower_case]
      <details class="ds-details" data-variant="outline" data-color="neutral" open>
        <summary id="${labelId}">${itemList.title}</summary>
        <nav aria-labelledby="${labelId}">
          <ul class="ds-list--unstyled">
            [#list itemList.items as item]
              <li>
                <a
                  class="component-link ds-focus--inset"
                  data-turbo-frame="content-view"
                  [#if item.docCount > 0]href="${item.url}"[/#if]
                  [#if item.key == currentItemKey && item.type == currentItemType]aria-current="page"[/#if]>

                  [@icon item=item /]

                  <span class="component-link--names">
                    <span class="component-link--display-name">${item.displayName}</span>
                    <span class="component-link--name">${item.key?keep_after(":")}</span>
                  </span>

                  [#if item.warningKey?has_content]
                    [#local warning=portal.localize(item.warningKey, locale, [])]
                    <span class="ds-tag" data-color="warning" data-size="sm" title="${warning}">
                      ${portal.localize(item.warningKey + ".label", locale, [])}
                      <span class="ds-sr-only">: ${warning}</span>
                    </span>
                  [/#if]

                  <span class="component-link--count" aria-hidden="true">${item.docCount}</span>
                  <span class="ds-sr-only">${portal.localize("part-finder.docCount", locale, [item.docCount?c])}</span>
                </a>
              </li>
            [/#list]
          </ul>
        </nav>
      </details>
    [/#list]
  </move-aria-current-on-visit>
[/#macro]

[#--
  The icon configured on a part, or the default icon of the type, from Lucide (https://lucide.dev, ISC license), the
  same as Content Studio uses: "box" for parts, "columns-2" for layouts and "globe" for pages. Blocks get the block from
  the icon of the Part finder, drawn like the Lucide icons.
  Like in Content Studio, a configured icon that only paints with "currentColor" is used as a mask, so it gets the
  color of the text. Other icons are shown as they are.
--]
[#macro icon item]
  [#if item.iconUrl?has_content && (item.iconColorable!false)]
    <span class="component-link--icon" style="--component-link--icon-url: url('${item.iconUrl}')" aria-hidden="true"></span>
  [#elseif item.iconUrl?has_content]
    <img class="component-link--icon" src="${item.iconUrl}" alt="">
  [#else]
    <svg class="component-link--icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      [#switch item.type]
        [#case "LAYOUT"]
          <rect width="18" height="18" x="3" y="3" rx="2" />
          <path d="M12 3v18" />
          [#break]
        [#case "PAGE"]
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
          <path d="M2 12h20" />
          [#break]
        [#case "BLOCK"]
          [#-- The block from the icon of the Part finder (see assets/images/block.svg) --]
          <rect x="2" y="8" width="20" height="13" rx="2" />
          <path d="M4 8V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4" />
          <path d="M14 8V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4" />
          [#break]
        [#default]
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5" />
          <path d="M12 22V12" />
      [/#switch]
    </svg>
  [/#if]
[/#macro]
