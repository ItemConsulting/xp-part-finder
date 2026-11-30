const path = require("node:path");
const postcssImport = require("postcss-import");
const postcssUrl = require("postcss-url");
const cssnano = require("cssnano");

// The element that Content Studio inserts the widget into its page with (see part-finder-widget.ftlh). Selectors in
// @scope only match the descendants of the scope root, except for `:scope`, so the root is the element around the
// Turbo Frame (which has "data-color-scheme").
const SCOPE_ROOT = "#part-finder-widget";

module.exports = (ctx) => {
  // postcss-cli (npm run build:postcss) passes the file it processes. Vite (Storybook) does not, and inlines
  // @import and rebases url() itself, so it needs no plugins.
  if (!ctx.file) {
    return {};
  }

  return {
    map: ctx.options.map,
    plugins: [
      postcssImport({
        root: ctx.file.dirname,
        path: [path.join(__dirname, "node_modules")],
      }),
      scopeTo(SCOPE_ROOT),
      // The first matching option is used. Assets imported from node_modules (such as fonts) are copied to
      // assets/fonts, since a path relative to the stylesheet would point outside the build directory.
      postcssUrl([
        {
          filter: "node_modules/**",
          url: "copy",
          assetsPath: "../fonts",
          useHash: true,
          hashOptions: { append: true },
        },
        {
          url: "copy",
        },
      ]),
      cssnano(),
    ],
  };
};

// Matches the selectors for the document (`html`, `body` and `:root`), which become `:scope` (the scope root)
const DOCUMENT_SELECTOR = /(^|[\s,>+~(])(?:html|body|:root)(?=$|[\s,.:[>+~)])/g;

// At-rules that contain style rules. Others (such as @font-face, @keyframes and @property) cannot be inside @scope.
const GROUPING_AT_RULES = ["layer", "media", "supports", "container"];

/**
 * The stylesheet is loaded into Content Studio's page, so every style rule is wrapped in `@scope (<root>) { }`, to
 * only style the Part finder. Rules for the document are applied to the scope root instead.
 */
function scopeTo(root) {
  return {
    postcssPlugin: "scope-to",
    OnceExit(css, { AtRule }) {
      wrapStyleRules(css, () => new AtRule({ name: "scope", params: `(${root})` }));
    },
  };
}

/**
 * Wraps each run of consecutive style rules in a new @scope rule, and does the same inside grouping at-rules
 */
function wrapStyleRules(container, createScope) {
  container.nodes.slice().reduce((scope, node) => {
    if (node.type === "rule") {
      node.selector = node.selector.replace(DOCUMENT_SELECTOR, "$1:scope");
      const currentScope = scope ?? node.before(createScope()).prev();
      currentScope.append(node);
      return currentScope;
    }

    if (node.type === "atrule" && node.nodes && GROUPING_AT_RULES.includes(node.name)) {
      wrapStyleRules(node, createScope);
    }

    return node.type === "comment" ? scope : undefined;
  }, undefined);
}
