[#-- @ftlvariable name="locale" type="String" --]
[#-- @ftlvariable name="currentItem" type="Object" --]
[#-- @ftlvariable name="currentItem.key" type="String" --]
[#-- @ftlvariable name="currentItem.headings" type="java.util.Map" --]
[#-- @ftlvariable name="currentItem.contents" type="java.util.ArrayList" --]
<turbo-frame id="content-view">
  [#-- Only the content in the project selected in Content Studio is listed --]
  [#if currentItem.contents?has_content]
    [@contentTable contents=currentItem.contents /]
  [#else]
    <p class="part-finder--message">${portal.localize("part-finder.no-usages", locale, [])}</p>
  [/#if]
</turbo-frame>

[#--
  Each row looks like a content item in Content Studio: the icon of the content type, and the display name with the
  path in muted text below. The first column can be sorted by display name or by path.
--]
[#macro contentTable contents]
  [#local headings=currentItem.headings]
  [#local nameSortDirection=headings.displayName.sortDirection!headings["_path"].sortDirection!""]

  [#-- The table is named after the component, since there is no heading --]
  [#local label=currentItem.displayName?has_content?then(currentItem.displayName + " (" + currentItem.key + ")", currentItem.key)]

  <table class="ds-table content-table" data-color="neutral" aria-label="${label}">
    <thead>
      <tr>
        <th scope="col" [#if nameSortDirection?has_content]aria-sort="${nameSortDirection}"[/#if]>
          [@sortLink heading=headings.displayName /]
          <span class="content-table--separator" aria-hidden="true">/</span>
          [@sortLink heading=headings["_path"] /]
        </th>
        <th scope="col" [#if headings.type.sortDirection?has_content]aria-sort="${headings.type.sortDirection}"[/#if]>
          [@sortLink heading=headings.type /]
        </th>
      </tr>
    </thead>
    <tbody>
    [#list contents as content]
      <tr>
        <td>
          <a class="content-table--label" href="${content.url}" target="_blank">
            [@contentTypeIcon content=content /]
            <span class="content-table--names">
              <span class="content-table--display-name">${content.displayName}</span>
              [#-- Prefer breaking long paths after "/" --]
              <span class="content-table--path">${content._path?esc?markup_string?replace("/", "<wbr>/")?no_esc}</span>
            </span>
          </a>
        </td>
        <td>
          <span class="content-table--names">
            <span>${content.typeTitle}</span>
            <span class="content-table--type-name">${content.type}</span>
          </span>
        </td>
      </tr>
    [/#list]
    </tbody>
  </table>
[/#macro]

[#macro sortLink heading]
  <a
    class="sort-link"
    href="${heading.url}"
    [#if heading.sortDirection?has_content]data-sort-direction="${heading.sortDirection}"[/#if]>${heading.text}</a>
[/#macro]

[#--
  Like in Content Studio, an icon that only paints with "currentColor" is used as a mask, so it gets the color of the
  text. Content without an icon gets the "file" icon from Lucide (https://lucide.dev, ISC license).
--]
[#macro contentTypeIcon content]
  [#if content.iconUrl?has_content && (content.iconColorable!false)]
    <span class="content-table--icon" style="--content-table--icon-url: url('${content.iconUrl}')" aria-hidden="true"></span>
  [#elseif content.iconUrl?has_content]
    <img class="content-table--icon" src="${content.iconUrl}" alt="">
  [#else]
    <svg class="content-table--icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
      <path d="M14 2v5a1 1 0 0 0 1 1h5" />
    </svg>
  [/#if]
[/#macro]
