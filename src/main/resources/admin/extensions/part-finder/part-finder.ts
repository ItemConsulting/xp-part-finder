import type { Request, Response, SortDirection } from "@enonic-types/core";
import { mappedRelativePath, requestHandler } from "/lib/enonic/static";
import { render } from "/lib/freemarker";
import { type AppBlocks, getAppBlocks, getBlockUsageFilter, queryBlockUsages } from "/lib/part-finder/blocks";
import {
  getComponentIcon,
  getComponentIcons,
  getContentTypeIcon,
  getFormFragmentIcon,
  getFormFragmentIcons,
  getLocalizer,
  getPartIcon,
  getPartIcons,
  type Localize,
  type SchemaIcon,
} from "/lib/part-finder/component-schemas";
import { querySiteApplicationKeys } from "/lib/part-finder/nodes";
import { getProject } from "/lib/part-finder/project";
import { getComponentAsAdmin, listComponentsAsAdmin } from "/lib/part-finder/schemas";
import {
  CONTENT_TYPE_ICON_PATH,
  FORM_FRAGMENT_ICON_PATH,
  find,
  getPartFinderUrl,
  LAYOUT_ICON_PATH,
  notNullOrUndefined,
  PAGE_ICON_PATH,
  PART_ICON_PATH,
  startsWith,
} from "/lib/part-finder/utils";
import { LanguageRange, Locale } from "/lib/time";
import { type Application, list as listApplications } from "/lib/xp/app";
import { getSupportedLocales, localize } from "/lib/xp/i18n";
import type { Project } from "/lib/xp/project";
import type { ComponentDescriptor, ComponentDescriptorType } from "/lib/xp/schema";
import { getComponentUsageFilter, getComponentUsages, type UsageSort } from "../../views/component-view/component-view";
import type { ComponentView, ComponentViewParams } from "../../views/component-view/component-view.freemarker";
import type { Header, Link } from "../../views/header/header.freemarker";
import {
  type ComponentUsages,
  getAppUsages,
  getBlockNavLinkList,
  getComponentNavLinkList,
  type NavItemType,
  queryComponentUsages,
  withSchemaKeys,
} from "../../views/navigation/navigation";
import type { ComponentList, PartFinderWidget } from "./part-finder.freemarker";

type ComponentRef = {
  key: string;
  type: ComponentDescriptorType;
};

type AppWithComponents = {
  app: Application;
  componentCount: number;
  firstComponent: ComponentRef;
  componentsByType: Record<ComponentDescriptorType, ComponentDescriptor[]>;
};

type PartFinderQueryParams = {
  params: {
    key: string;
    type: string;
    sort?: string;
    dir?: string;
    /**
     * The project selected in Content Studio. part-finder-widget.ts adds it to every request from the Turbo Frames.
     */
    project?: string;
  };
};

const LOCALE_DEFAULT = "en";
const COMPONENT_TYPES: ComponentDescriptorType[] = ["PART", "LAYOUT", "PAGE"];
const NO_COMPONENTS: Record<ComponentDescriptorType, ComponentDescriptor[]> = { PART: [], LAYOUT: [], PAGE: [] };
const PART_FINDER_FRAME_ID = "part-finder";
const CONTENT_VIEW_FRAME_ID = "content-view";
const STATIC_PATH = "/_static";
const view = resolve("part-finder.ftlh");
const widgetView = resolve("part-finder-widget.ftlh");
const componentView = resolve("../../views/component-view/component-view.ftlh");

/**
 * Content Studio shows the extension by inserting its HTML into its own page. That HTML is a thin shell (the widget),
 * which loads the Part finder into a Turbo Frame. Navigation then happens in Turbo Frames, by requests to this
 * controller with a "turbo-frame" header. The files in assets/ are served on the "_static" sub path, and the icons of
 * parts, layouts, pages, content types and form fragments (blocks) on the "_icon" sub path.
 */
export function GET(req: Request<PartFinderQueryParams>): Response {
  return isSubPathRequest(req, `${STATIC_PATH}/`)
    ? serveStatic(req)
    : isSubPathRequest(req, PART_ICON_PATH)
      ? serveIcon(getSubPath(req, PART_ICON_PATH), getPartIcon)
      : isSubPathRequest(req, LAYOUT_ICON_PATH)
        ? serveIcon(getSubPath(req, LAYOUT_ICON_PATH), (key) => getComponentIcon("LAYOUT", key))
        : isSubPathRequest(req, PAGE_ICON_PATH)
          ? serveIcon(getSubPath(req, PAGE_ICON_PATH), (key) => getComponentIcon("PAGE", key))
          : isSubPathRequest(req, CONTENT_TYPE_ICON_PATH)
            ? serveIcon(getSubPath(req, CONTENT_TYPE_ICON_PATH), getContentTypeIcon)
            : isSubPathRequest(req, FORM_FRAGMENT_ICON_PATH)
              ? serveIcon(getSubPath(req, FORM_FRAGMENT_ICON_PATH), getFormFragmentIcon)
              : req.headers["turbo-frame"]
                ? renderPartFinder(req)
                : renderWidget(req);
}

function isSubPathRequest(req: Request, subPath: string): boolean {
  return startsWith(req.path, `${req.contextPath}${subPath}`);
}

/**
 * Returns the rest of the path after a sub path, e.g. the part key in "_icon/part/no.item.starter:article-header"
 */
function getSubPath(req: Request, subPath: string): string {
  return req.path.substring(`${req.contextPath}${subPath}`.length);
}

/**
 * The key of a schema in an application, e.g. "my.app:article-header" (component, content type or form fragment)
 */
const SCHEMA_KEY_PATTERN = /^[a-zA-Z0-9._-]+:[a-zA-Z0-9._-]+$/;

/**
 * Serves the icon of the schema with the key. The URLs of icons have the hash of the icon (see `getComponentIconUrl`),
 * so they can be cached for a long time. Responds with "404 Not Found" if the key is invalid or there is no icon.
 */
function serveIcon(key: string, getIcon: (key: string) => SchemaIcon | undefined): Response {
  const icon = SCHEMA_KEY_PATTERN.test(key) ? getIcon(key) : undefined;

  return icon
    ? {
        body: icon.data,
        contentType: icon.mimeType,
        headers: {
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      }
    : {
        status: 404,
      };
}

function serveStatic(req: Request): Response {
  return requestHandler(req, {
    root: "/assets",
    relativePath: mappedRelativePath(STATIC_PATH),
    index: false,
    // The file names of the stylesheet and scripts do not change between versions, so the browser must revalidate them
    cacheControl: () => "no-cache",
  });
}

function renderWidget(req: Request<PartFinderQueryParams>): Response {
  return {
    contentType: "text/html",
    body: render<PartFinderWidget>(widgetView, {
      staticUrl: `${req.contextPath}${STATIC_PATH}`,
      partFinderUrl: req.params.key
        ? getPartFinderUrl({ key: req.params.key, type: req.params.type ?? "" })
        : getPartFinderUrl(),
    }),
  };
}

function renderPartFinder(req: Request<PartFinderQueryParams>): Response {
  const locale = getLocale(req);
  const project = getProject(req.params.project);

  if (!project) {
    return renderMessage(req, localize({ key: "part-finder.no-project", locale }));
  }

  const installedApps = listAppsWithComponents(project.id);

  if (installedApps.length === 0) {
    return renderMessage(req, localize({ key: "part-finder.no-applications", locale }));
  }

  const isContentViewRequest = req.headers["turbo-frame"] === CONTENT_VIEW_FRAME_ID;
  // The navigation needs the usages, and so does finding the component to start on, when no component is selected
  const usages = isContentViewRequest && req.params.key ? undefined : queryComponentUsages(project.id);
  const startComponent = usages && !req.params.key ? getStartComponent(installedApps[0], usages) : undefined;
  const currentItemKey = req.params.key ?? startComponent?.key ?? "";
  const currentItemType = startComponent?.type ?? parseItemType(req.params.type);
  const title = localize({
    key: "part-finder.pageTitle",
    locale,
    values: [currentItemKey],
  });

  const currentAppKey = getAppKey(currentItemKey);
  const currentAppComponents =
    find(installedApps, (it) => it.app.key === currentAppKey)?.componentsByType ?? NO_COMPONENTS;
  // Titles of components are localized in the language of the request that their application supports best
  const localizeInApp = getLocalizer(currentAppKey, req.headers["Accept-Language"]);

  // Blocks are only looked up when they are shown, in the navigation or in the component view
  const appBlocks =
    currentItemType === "BLOCK" || !isContentViewRequest
      ? getAppBlocks(currentAppKey, currentAppComponents)
      : undefined;

  const currentItem = currentItemType
    ? getCurrentItem({
        key: currentItemKey,
        type: currentItemType,
        appBlocks,
        sort: {
          field: req.params.sort ?? "_path",
          direction: parseSortDirection(req.params.dir) ?? "ASC",
        },
        locale,
        localize: localizeInApp,
        acceptLanguage: req.headers["Accept-Language"],
        project,
      })
    : undefined;

  if (!currentItem) {
    return {
      status: 404,
      body: "<h1>Component not found</h1>",
    };
  }

  // In the content view frame, only render the component view
  if (isContentViewRequest) {
    return {
      body: wrapInHtml({
        markup: render<ComponentViewParams>(componentView, {
          locale,
          currentItem,
        }),
        title,
      }),
    };
  }

  const navUsages = usages ?? queryComponentUsages(project.id);
  const blockNavLinkList = appBlocks
    ? getBlockNavLinkList(
        appBlocks,
        queryBlockUsages(project.id, appBlocks),
        getFormFragmentIcons(appBlocks.blocks.map((block) => `${appBlocks.appKey}:${block.name}`)),
      )
    : undefined;
  const itemLists = [
    ...getComponentNavLinkList(navUsages, currentAppKey, currentAppComponents, localizeInApp, {
      PART: getPartIcons(currentAppKey),
      LAYOUT: getComponentIcons(currentAppKey, "LAYOUT"),
      PAGE: getComponentIcons(currentAppKey, "PAGE"),
    }),
    blockNavLinkList,
  ].filter(notNullOrUndefined);

  const filters = installedApps.map<Link>((appWithComponents) => {
    const startComponent = getStartComponent(appWithComponents, navUsages);

    return {
      text: appWithComponents.app.key,
      url: getPartFinderUrl({
        key: startComponent.key,
        type: startComponent.type,
      }),
    };
  });

  return {
    body: wrapInHtml({
      markup: render<ComponentList & ComponentViewParams & Header>(view, {
        locale,
        filters,
        currentItemKey,
        currentItemType,
        currentAppKey,
        currentItem,
        itemLists,
      }),
      title,
    }),
  };
}

/**
 * Lists the content using a component, or a block from the blocks library. Returns undefined for a block if the
 * application has no blocks, does not use them in any content type, component or mixin, or the key has no block name.
 */
function getCurrentItem({
  key,
  type,
  appBlocks,
  sort,
  locale,
  localize,
  acceptLanguage,
  project,
}: {
  key: string;
  type: NavItemType;
  appBlocks: AppBlocks | undefined;
  sort: UsageSort;
  locale: string;
  localize: Localize;
  acceptLanguage: string | undefined;
  project: Project;
}): ComponentView | undefined {
  if (type === "BLOCK") {
    const blockName = key.split(":")[1];
    const block = appBlocks ? find(appBlocks.blocks, (it) => it.name === blockName) : undefined;
    const usageFilter = appBlocks ? getBlockUsageFilter(appBlocks, blockName) : undefined;

    return usageFilter
      ? getComponentUsages(
          { key, type, displayName: block?.label ?? "" },
          usageFilter,
          sort,
          locale,
          acceptLanguage,
          project,
        )
      : undefined;
  }

  return getComponentUsages(
    {
      key,
      type,
      displayName: getComponentDisplayName(getComponentAsAdmin({ key, type }), localize),
    },
    getComponentUsageFilter({ key, type }),
    sort,
    locale,
    acceptLanguage,
    project,
  );
}

/**
 * Returns the localized title of a component, like Content Studio shows it, or an empty string if it has no schema
 */
function getComponentDisplayName(component: ComponentDescriptor | undefined, localize: Localize): string {
  return component ? localize(component.titleI18nKey, component.title) : "";
}

/**
 * Renders a message in the Turbo Frame that requested it, instead of the Part finder or the component view
 */
function renderMessage(req: Request, message: string): Response {
  const frameId = req.headers["turbo-frame"] === CONTENT_VIEW_FRAME_ID ? CONTENT_VIEW_FRAME_ID : PART_FINDER_FRAME_ID;

  return {
    body: wrapInHtml({
      markup: `<turbo-frame id="${frameId}"><p class="part-finder--message">${escapeHtml(message)}</p></turbo-frame>`,
      title: message,
    }),
  };
}

function getLocale(req: Request): string {
  const acceptLanguage = req.headers["Accept-Language"];

  if (!acceptLanguage) {
    return LOCALE_DEFAULT;
  }
  const languageRange = LanguageRange.parse(acceptLanguage);
  return Locale.filterTags(languageRange, getSupportedLocales(["i18n/phrases"]))[0] ?? LOCALE_DEFAULT;
}

/**
 * Lists the applications used by a site in the project that have components, with the most components first
 */
function listAppsWithComponents(projectId: string): AppWithComponents[] {
  const siteApplicationKeys = querySiteApplicationKeys(projectId);

  return listApplications()
    .filter((app) => siteApplicationKeys.indexOf(app.key.toLowerCase()) !== -1)
    .map(getAppWithComponents)
    .filter(notNullOrUndefined)
    .sort(byComponentCountDescending);
}

/**
 * Lists each component type of the application once, and derives both the number of components and the first
 * component (alphabetically, in the order parts, layouts, pages) from that. Returns undefined if it has no components.
 */
function getAppWithComponents(app: Application): AppWithComponents | undefined {
  const componentsByType = COMPONENT_TYPES.map<ComponentDescriptor[]>((type) =>
    listComponentsAsAdmin({ type, application: app.key }),
  );
  const firstComponent = componentsByType.map(getFirstAlphabetically).filter(notNullOrUndefined)[0];

  return firstComponent
    ? {
        app,
        componentCount: componentsByType.reduce((sum, components) => sum + components.length, 0),
        firstComponent,
        componentsByType: {
          PART: componentsByType[0],
          LAYOUT: componentsByType[1],
          PAGE: componentsByType[2],
        },
      }
    : undefined;
}

/**
 * The component to show when selecting an application: the first component that is used in content, or else the first
 * component in the application
 */
function getStartComponent(appWithComponents: AppWithComponents, usages: ComponentUsages): ComponentRef {
  return getFirstUsedComponent(appWithComponents, usages) ?? appWithComponents.firstComponent;
}

/**
 * Returns the first component (alphabetically, in the order parts, layouts, pages) of the application that is used in
 * content
 */
function getFirstUsedComponent(
  { app, componentsByType }: AppWithComponents,
  usages: ComponentUsages,
): ComponentRef | undefined {
  return COMPONENT_TYPES.map((type) =>
    getFirstAlphabetically(
      withSchemaKeys(getAppUsages(usages[type], app.key), componentsByType[type]).map<ComponentRef>((bucket) => ({
        key: bucket.key,
        type,
      })),
    ),
  ).filter(notNullOrUndefined)[0];
}

function getFirstAlphabetically<T extends { key: string }>(items: T[]): T | undefined {
  return items.reduce<T | undefined>(
    (first, item) => (!first || item.key.localeCompare(first.key) < 0 ? item : first),
    undefined,
  );
}

function byComponentCountDescending(a: AppWithComponents, b: AppWithComponents): number {
  return b.componentCount - a.componentCount || a.app.key.localeCompare(b.app.key);
}

function getAppKey(key: string): string {
  return key.split(":")[0];
}

function wrapInHtml({ markup, title }: { markup: string; title: string }): string {
  return `<!DOCTYPE html><html lang="en"><head><title>${escapeHtml(title)}</title></head><body>${markup}</body></html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function parseItemType(str: string = ""): NavItemType | undefined {
  const uppercasedStr = str.toUpperCase();

  if (uppercasedStr === "PAGE" || uppercasedStr === "LAYOUT" || uppercasedStr === "PART" || uppercasedStr === "BLOCK") {
    return uppercasedStr;
  }

  return undefined;
}

function parseSortDirection(str: string = ""): SortDirection | undefined {
  const uppercasedStr = str.toUpperCase();

  if (uppercasedStr === "ASC" || uppercasedStr === "DESC") {
    return uppercasedStr;
  }

  return undefined;
}
