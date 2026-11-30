import type { AppBlocks, BlockUsageBucket } from "/lib/part-finder/blocks";
import type { IconInfo, Localize } from "/lib/part-finder/component-schemas";
import { connectToProject } from "/lib/part-finder/project";
import {
  difference,
  getComponentIconUrl,
  getFormFragmentIconUrl,
  getNameFromKey,
  getPartFinderUrl,
  indexBy,
  startsWith,
} from "/lib/part-finder/utils";
import type { Aggregations, DateBucket, NumericBucket } from "/lib/xp/node";
import type { ComponentDescriptor, ComponentDescriptorType } from "/lib/xp/schema";
import type { ComponentNavLink, ComponentNavLinkList } from "./navigation.freemarker";

type WithKey = {
  key: string;
};

type WithDocCount = WithKey & {
  docCount: number;
};

/**
 * The icons of the components of an application, by type and component key. Components of different types can have
 * the same key.
 */
export type ComponentIcons = Record<ComponentDescriptorType, Record<string, IconInfo>>;

/**
 * A component or block that has a schema in the application
 */
type NavItemSchema = WithKey & {
  displayName: string;
  iconUrl?: string;
  iconColorable?: boolean;
};

/**
 * The types of items in the navigation: component types, and blocks from the blocks library
 */
export type NavItemType = ComponentDescriptorType | "BLOCK";

type UsageBucket = DateBucket | NumericBucket;

/**
 * Components used in content, by component type. Each bucket has the component key and number of content using it.
 */
export type ComponentUsages = Record<ComponentDescriptorType, UsageBucket[]>;

/**
 * Counts the usages of all components in the project, with a single aggregation query
 */
export function queryComponentUsages(projectId: string): ComponentUsages {
  const aggregations = {
    part: {
      terms: {
        field: `components.part.descriptor`,
        size: 1000,
      },
    },
    layout: {
      terms: {
        field: `components.layout.descriptor`,
        size: 1000,
      },
    },
    page: {
      terms: {
        field: `components.page.descriptor`,
        size: 1000,
      },
    },
  } satisfies Aggregations;

  const res = connectToProject(projectId).query<typeof aggregations>({
    count: 0,
    aggregations,
    filters: {
      notExists: {
        field: "archivedTime",
      },
    },
  });

  return {
    PART: res.aggregations.part.buckets,
    LAYOUT: res.aggregations.layout.buckets,
    PAGE: res.aggregations.page.buckets,
  };
}

/**
 * Returns the usage buckets of the components in an application.
 *
 * XP indexes descriptors in lowercase, so the bucket keys are lowercased (see `withSchemaKeys`).
 */
export function getAppUsages(buckets: UsageBucket[], appKey: string): UsageBucket[] {
  const prefix = `${appKey.toLowerCase()}:`;
  return buckets.filter((bucket) => startsWith(bucket.key.toLowerCase(), prefix));
}

/**
 * XP indexes descriptors in lowercase, so the keys of the usage buckets are lowercased (e.g. "my.app:mypart" instead of
 * "my.app:myPart"). Replaces each bucket key with the key of the component schema that matches it case-insensitively,
 * to restore the original casing. Buckets without a matching schema keep their key.
 */
export function withSchemaKeys<Bucket extends WithKey>(buckets: Bucket[], components: WithKey[]): Bucket[] {
  const componentsByLowerCaseKey = indexBy(components, (component) => component.key.toLowerCase());

  return buckets.map((bucket) => {
    const component = componentsByLowerCaseKey[bucket.key.toLowerCase()];
    return component ? { ...bucket, key: component.key } : bucket;
  });
}

/**
 * Lists the parts, layouts and pages of the application. Pass in the components of the application, that are already
 * listed by the caller, a function that localizes the application's phrases, and the icons of its components.
 */
export function getComponentNavLinkList(
  usages: ComponentUsages,
  currentAppKey: string,
  componentsByType: Record<ComponentDescriptorType, ComponentDescriptor[]>,
  localize: Localize,
  icons: ComponentIcons,
): ComponentNavLinkList[] {
  const toSchema = (component: ComponentDescriptor) => getComponentSchema(component, localize, icons);

  return [
    {
      title: "Parts",
      items: getNavLinks(getAppUsages(usages.PART, currentAppKey), componentsByType.PART.map(toSchema), "PART"),
    },
    {
      title: "Layouts",
      items: getNavLinks(getAppUsages(usages.LAYOUT, currentAppKey), componentsByType.LAYOUT.map(toSchema), "LAYOUT"),
    },
    {
      title: "Pages",
      items: getNavLinks(getAppUsages(usages.PAGE, currentAppKey), componentsByType.PAGE.map(toSchema), "PAGE"),
    },
  ].filter(hasItems);
}

/**
 * The display name is the localized title, like in Content Studio. The icon is served by the controller (see
 * `getComponentIconUrl`). Components without an icon show the default icon of their type.
 */
function getComponentSchema(component: ComponentDescriptor, localize: Localize, icons: ComponentIcons): NavItemSchema {
  const icon = icons[component.type][component.key];

  return {
    key: component.key,
    displayName: localize(component.titleI18nKey, component.title || getNameFromKey(component.key)),
    iconUrl: icon ? getComponentIconUrl(component.type, component.key, icon.hash) : undefined,
    iconColorable: icon?.colorable,
  };
}

/**
 * Lists the blocks of an application from the blocks library. Returns undefined if there are none. Pass in the icons
 * of the blocks, by block key (see `getFormFragmentIcons`).
 */
export function getBlockNavLinkList(
  appBlocks: AppBlocks,
  blockUsages: BlockUsageBucket[],
  blockIcons: Record<string, IconInfo>,
): ComponentNavLinkList | undefined {
  const list = {
    title: "Blocks",
    items: getNavLinks(
      blockUsages,
      appBlocks.blocks.map((block) => {
        const key = `${appBlocks.appKey}:${block.name}`;
        const icon = blockIcons[key];

        return {
          key,
          displayName: block.label || block.name,
          iconUrl: icon ? getFormFragmentIconUrl(key, icon.hash) : undefined,
          iconColorable: icon?.colorable,
        };
      }),
      "BLOCK",
    ),
  };

  return hasItems(list) ? list : undefined;
}

function hasItems(list: ComponentNavLinkList): boolean {
  return list.items.length > 0;
}

/**
 * Lists both the items used in content (with a warning if they no longer have a schema) and the unused ones,
 * alphabetically by display name
 */
function getNavLinks(usages: WithDocCount[], itemsWithSchema: NavItemSchema[], type: NavItemType): ComponentNavLink[] {
  const buckets = withSchemaKeys(usages, itemsWithSchema);
  const schemasByKey = indexBy(itemsWithSchema, (item) => item.key);

  const unusedItems = difference(itemsWithSchema, buckets, keysEqual).map((item) => getNavLink(item, 0, type));

  const itemsUsedInContent = buckets.map((bucket) => {
    const schema = schemasByKey[bucket.key];

    return schema
      ? getNavLink(schema, bucket.docCount, type)
      : getNavLink(
          { key: bucket.key, displayName: getNameFromKey(bucket.key) },
          bucket.docCount,
          type,
          "part-finder.missing-schema",
        );
  });

  return [...itemsUsedInContent, ...unusedItems].sort(byDisplayName);
}

function getNavLink(
  item: NavItemSchema,
  docCount: number,
  type: NavItemType,
  warningKey?: string | undefined,
): ComponentNavLink {
  return {
    docCount,
    key: item.key,
    displayName: item.displayName,
    iconUrl: item.iconUrl,
    iconColorable: item.iconColorable,
    type,
    url: getPartFinderUrl({
      key: item.key,
      type,
    }),
    warningKey,
  };
}

function byDisplayName(x: ComponentNavLink, y: ComponentNavLink): number {
  return x.displayName.localeCompare(y.displayName) || x.key.localeCompare(y.key);
}

function keysEqual(x: WithKey, y: WithKey): boolean {
  return x.key === y.key;
}
