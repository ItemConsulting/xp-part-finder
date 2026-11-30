[#-- @ftlvariable name="displayName" type="String" --]
[#-- @ftlvariable name="locale" type="String" --]
[#-- @ftlvariable name="currentAppKey" type="String" --]
[#-- @ftlvariable name="filters" type="java.util.ArrayList" --]

<header class="header">
  <h1 class="ds-sr-only">
    ${portal.localize("part-finder.displayName", locale, [])}
  </h1>

  [#if filters?size > 1]
    <div class="header--toolbar">
      <div class="ds-sr-only" id="header-nav-label">
        ${portal.localize("part-finder.applications", locale, [])}
      </div>
      <nav class="header--filters" aria-labelledby="header-nav-label">
        [#-- Buttons like in the toolbar of Content Studio, where the current application looks pressed --]
        [#list filters as filter]
          <a
            class="ds-button header--filter"
            data-variant="tertiary"
            data-color="neutral"
            href="${filter.url}"
            [#if filter.text == currentAppKey]aria-current="page"[/#if]>

            ${filter.text}
          </a>
        [/#list]
      </nav>
    </div>
  [/#if]
</header>
