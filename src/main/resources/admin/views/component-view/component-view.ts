import type { FieldSortDsl, Filter, SortDirection } from "@enonic-types/core";
import { type ContentTypeInfo, getContentType } from "/lib/part-finder/component-schemas";
import { connectToProject } from "/lib/part-finder/project";
import {
  forceArray,
  fromEntries,
  getContentTypeIconUrl,
  getNameFromKey,
  getPartFinderUrl,
  indexBy,
  notNullOrUndefined,
  startsWith,
  unique,
} from "/lib/part-finder/utils";
import { getToolUrl } from "/lib/xp/admin";
import { localize } from "/lib/xp/i18n";
import type { Node, RepoConnection } from "/lib/xp/node";
import type { Project } from "/lib/xp/project";
import type { AriaSortDirection, ComponentView, Heading, SortField, Usage } from "./component-view.freemarker";

/**
 * The sort that the table of usages is ordered by
 */
export type UsageSort = Required<Pick<FieldSortDsl, "field" | "direction">>;

type ContentNode = Node<{
  displayName?: string;
  type: string;
}>;

const CONTENT_ROOT_PATH = "/content";
const SORT_FIELDS: SortField[] = ["displayName", "_path", "type"];

/**
 * The maximum number of usages shown
 */
const MAX_USAGES = 10000;

const ARIA_SORT_DIRECTION: Record<SortDirection, AriaSortDirection> = {
  ASC: "ascending",
  DESC: "descending",
} as const;

/**
 * Lists the content in the project matching `usageFilter` (the content using the component). The content types are
 * shown like in Content Studio, with their localized titles (in the language of `acceptLanguage`) and icons.
 */
export function getComponentUsages(
  component: { key: string; type: string; displayName: string },
  usageFilter: Filter,
  sort: UsageSort,
  locale: string,
  acceptLanguage: string | undefined,
  project: Project,
): ComponentView {
  const connection = connectToProject(project.id);
  const nodes = getContentNodes(connection, queryUsageIds(connection, usageFilter, sort));
  // Each content type is looked up once
  const contentTypes = getContentTypes(unique(nodes.map((node) => node.type)), acceptLanguage);

  return {
    key: component.key,
    displayName: component.displayName,
    contents: nodes.map((node) => getUsageObject(project.id, node, contentTypes[node.type])),
    headings: getHeadings(component, sort, locale),
  };
}

/**
 * Returns the content types with the names, by name. Content types that do not exist are left out.
 */
function getContentTypes(
  contentTypeNames: string[],
  acceptLanguage: string | undefined,
): Record<string, ContentTypeInfo> {
  return fromEntries(
    contentTypeNames
      .map((name): [string, ContentTypeInfo | undefined] => [name, getContentType(name, acceptLanguage)])
      .filter((entry): entry is [string, ContentTypeInfo] => entry[1] !== undefined),
  );
}

/**
 * Matches the content using a part, layout or page
 */
export function getComponentUsageFilter(component: { key: string; type: string }): Filter {
  return {
    hasValue: {
      field: `components.${component.type}.descriptor`,
      values: [component.key],
    },
  };
}

/**
 * Returns the ids of the content matching the filter, in the order of the sort
 */
function queryUsageIds(connection: RepoConnection, usageFilter: Filter, sort: UsageSort): string[] {
  return connection
    .query({
      count: MAX_USAGES,
      sort: {
        field: sort.field,
        direction: sort.direction,
      },
      filters: [
        usageFilter,
        {
          notExists: {
            field: "archivedTime",
          },
        },
      ],
    })
    .hits.map((hit) => hit.id);
}

/**
 * Fetches the content with the ids with a single lookup, and returns them in the order of the ids
 */
function getContentNodes(connection: RepoConnection, ids: string[]): ContentNode[] {
  const nodesById = indexBy(forceArray(connection.get<ContentNode>(ids)), (node) => node._id);

  return ids.map((id) => nodesById[id]).filter(notNullOrUndefined);
}

function getHeadings(
  component: { key: string; type: string },
  sort: UsageSort,
  locale: string,
): Record<SortField, Heading> {
  return fromEntries(SORT_FIELDS.map((name): [string, Heading] => [name, getHeading(component, sort, locale, name)]));
}

function getHeading(
  component: { key: string; type: string },
  sort: UsageSort,
  locale: string,
  name: SortField,
): Heading {
  return {
    name,
    text: localize({
      key: `part-finder.heading.${name}`,
      locale,
    }),
    url: getPartFinderUrl({
      key: component.key,
      type: component.type,
      sort: name,
      dir:
        name === sort.field
          ? // if current, use opposite direction
            sort.direction === "ASC"
            ? "DESC"
            : "ASC"
          : sort.direction,
    }),
    sortDirection: sort.field === name ? ARIA_SORT_DIRECTION[sort.direction] : undefined,
  };
}

function getUsageObject(projectId: string, content: ContentNode, contentType: ContentTypeInfo | undefined): Usage {
  return {
    url: getEditContentUrl(projectId, content),
    displayName: content.displayName ?? content._name,
    _path: startsWith(content._path, CONTENT_ROOT_PATH)
      ? content._path.substring(CONTENT_ROOT_PATH.length)
      : content._path,
    type: content.type,
    typeTitle: contentType?.title ?? getNameFromKey(content.type),
    iconUrl: contentType?.iconHash ? getContentTypeIconUrl(content.type, contentType.iconHash) : undefined,
    iconColorable: contentType?.iconColorable,
  };
}

function getEditContentUrl(projectId: string, content: ContentNode): string {
  return getContentStudioUrl(`/${projectId}/edit/${content._id}`);
}

function getContentStudioUrl(path: string): string {
  return `${getToolUrl("com.enonic.app.contentstudio", "main")}${path}`;
}
