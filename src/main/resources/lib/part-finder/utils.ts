import { extensionUrl } from "/lib/xp/admin";
import type { ComponentDescriptorType } from "/lib/xp/schema";

export function forceArray<A>(data: A | Array<A> | undefined | null): Array<A>;
export function forceArray<A>(data: A | ReadonlyArray<A> | undefined | null): ReadonlyArray<A>;
export function forceArray<A>(data: A | Array<A> | undefined | null): ReadonlyArray<A> {
  data = data ?? [];
  return Array.isArray(data) ? data : [data];
}

export function notNullOrUndefined<T>(val: T | null | undefined): val is T {
  return val !== null && val !== undefined;
}

export function assertIsDefined<T>(value: T): asserts value is NonNullable<T> {
  if (value === undefined || value === null) {
    throw new Error(`${value} is not defined`);
  }
}

export function find<T, S extends T>(arr: T[], predicate: (value: T) => value is S): S | undefined;
export function find<T>(arr: T[], predicate: (value: T) => boolean): T | undefined;
export function find<T>(arr: T[], predicate: (value: T) => boolean): T | undefined {
  // For performance reasons we use a for-loop here, instead of array methods (see "Functional programming" in AGENTS.md)
  for (let i = 0; i < arr.length; i++) {
    if (predicate(arr[i])) {
      return arr[i];
    }
  }

  return undefined;
}

export function difference<A, B>(xs: A[], ys: B[], predicate: (x: A, y: B) => boolean): A[] {
  return xs.filter((x) => !ys.some((y) => predicate(x, y)));
}

export function unique(arr: string[]): string[] {
  return arr.filter((value, index, all) => all.indexOf(value) === index);
}

export function objectKeys<Obj extends object>(obj: Obj): (keyof Obj)[] {
  return Object.keys(obj) as (keyof Obj)[];
}

export function startsWith(str: string, searchString: string): boolean {
  return str.substring(0, searchString.length) === searchString;
}

export function flatMap<A, B>(arr: A[], f: (val: A, index: number) => B[]): B[] {
  // For performance reasons we use a for-loop here, instead of array methods (see "Functional programming" in AGENTS.md)
  const result: B[] = [];

  for (let i = 0; i < arr.length; i++) {
    const values = f(arr[i], i);

    for (let j = 0; j < values.length; j++) {
      result.push(values[j]);
    }
  }

  return result;
}

/**
 * Creates a lookup object from a list, using `getKey` to create the key of each value. Later values with the same key
 * replace earlier ones.
 */
export function indexBy<A>(arr: A[], getKey: (val: A) => string): Record<string, A> {
  // For performance reasons we use a for-loop here, instead of array methods (see "Functional programming" in AGENTS.md)
  const result: Record<string, A> = {};

  for (let i = 0; i < arr.length; i++) {
    result[getKey(arr[i])] = arr[i];
  }

  return result;
}

/**
 * Creates an object from a list of key-value pairs (like `Object.fromEntries`, which Nashorn does not have)
 */
export function fromEntries<A>(entries: [string, A][]): Record<string, A> {
  // For performance reasons we use a for-loop here, instead of array methods (see "Functional programming" in AGENTS.md)
  const result: Record<string, A> = {};

  for (let i = 0; i < entries.length; i++) {
    result[entries[i][0]] = entries[i][1];
  }

  return result;
}

/**
 * Groups the values of a list by the key `getKey` creates for each value, keeping the order of the list in each group
 */
export function groupBy<A>(arr: A[], getKey: (val: A) => string): Record<string, A[]> {
  // For performance reasons we use a for-loop here, instead of array methods (see "Functional programming" in AGENTS.md)
  const result: Record<string, A[]> = {};

  for (let i = 0; i < arr.length; i++) {
    const key = getKey(arr[i]);
    result[key] = result[key] ?? [];
    result[key].push(arr[i]);
  }

  return result;
}

export function stringAfterLast(str: string, delimiter: string): string {
  return str.substring(str.lastIndexOf(delimiter) + 1);
}

/**
 * Returns the URL of the Part finder extension, in the admin tool that is currently showing it (Content Studio)
 */
export function getPartFinderUrl(params: Record<string, string> = {}): string {
  return extensionUrl({
    application: app.name,
    extension: "part-finder",
    params,
  });
}

/**
 * Sub paths of the Part finder extension that serve the icons of parts, layouts, pages, content types and form
 * fragments (blocks)
 */
export const PART_ICON_PATH = "/_icon/part/";
export const LAYOUT_ICON_PATH = "/_icon/layout/";
export const PAGE_ICON_PATH = "/_icon/page/";
export const CONTENT_TYPE_ICON_PATH = "/_icon/content-type/";
export const FORM_FRAGMENT_ICON_PATH = "/_icon/form-fragment/";

const COMPONENT_ICON_PATHS: Record<ComponentDescriptorType, string> = {
  PART: PART_ICON_PATH,
  LAYOUT: LAYOUT_ICON_PATH,
  PAGE: PAGE_ICON_PATH,
};

/**
 * Returns the URL of the icon of a part, layout or page. The hash of the icon changes the URL when the icon changes,
 * so the icon can be cached.
 */
export function getComponentIconUrl(type: ComponentDescriptorType, key: string, hash: string): string {
  return `${getPartFinderUrl()}${COMPONENT_ICON_PATHS[type]}${key}?hash=${hash}`;
}

/**
 * Returns the URL of the icon of a content type, with the hash of the icon (see `getComponentIconUrl`)
 */
export function getContentTypeIconUrl(contentTypeName: string, hash: string): string {
  return `${getPartFinderUrl()}${CONTENT_TYPE_ICON_PATH}${contentTypeName}?hash=${hash}`;
}

/**
 * Returns the URL of the icon of a form fragment, with the hash of the icon (see `getComponentIconUrl`)
 */
export function getFormFragmentIconUrl(formFragmentName: string, hash: string): string {
  return `${getPartFinderUrl()}${FORM_FRAGMENT_ICON_PATH}${formFragmentName}?hash=${hash}`;
}

/**
 * Returns the name of a component or block, without the application key (e.g. "article-header")
 */
export function getNameFromKey(key: string): string {
  return stringAfterLast(key, ":");
}
