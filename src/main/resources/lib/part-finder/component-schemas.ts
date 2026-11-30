import type { ByteSource } from "@enonic-types/core";
import { fromEntries, notNullOrUndefined } from "/lib/part-finder/utils";

/**
 * The icon of a part or form fragment
 */
export type IconInfo = {
  /**
   * MD5 hash of the icon, which changes the URL of the icon when it changes
   */
  hash: string;
  /**
   * The icon is an SVG that only paints with "currentColor", so it can take the color of the text
   */
  colorable: boolean;
};

/**
 * Localizes the phrase with a key in the phrases of an application, or returns the default value
 */
export type Localize = (key: string | undefined, defaultValue: string) => string;

type JavaLocalizer = {
  localize(key: string | null, defaultValue: string): string;
};

/**
 * A content type, as shown in Content Studio
 */
export type ContentTypeInfo = {
  /**
   * The localized title
   */
  title: string;
  /**
   * MD5 hash of the icon, if the content type (or one of its super types) has one
   */
  iconHash?: string;
  iconColorable?: boolean;
};

type JavaSchemaIcon = {
  mimeType(): string;
  data(): ByteSource;
};

type ComponentSchemaBean = {
  getLocalizer(applicationKey: string, acceptLanguage: string | null): JavaLocalizer;
  getPartIcons(applicationKey: string): object;
  getComponentIcons(applicationKey: string, type: FileIconComponentType): object;
  getComponentIcon(type: FileIconComponentType, componentKey: string): JavaSchemaIcon | null;
  getPartIcon(partKey: string): JavaSchemaIcon | null;
  getContentType(contentTypeName: string, acceptLanguage: string | null): object | null;
  getContentTypeIcon(contentTypeName: string): JavaSchemaIcon | null;
  getFormFragmentIconInfo(formFragmentName: string): object | null;
  getFormFragmentIcon(formFragmentName: string): JavaSchemaIcon | null;
};

export type SchemaIcon = { mimeType: string; data: ByteSource };

/**
 * The component types whose icons are read from files in their directories (XP reads the icons of parts itself)
 */
export type FileIconComponentType = "LAYOUT" | "PAGE";

// XP's JavaScript libraries do not give access to the localized titles or the icons of other applications' components,
// so they are read in Java, like Content Studio does (see ComponentSchemaBean.java)
const bean = __.newBean<ComponentSchemaBean>("no.item.partfinder.ComponentSchemaBean");

/**
 * Returns a function that localizes the phrases of an application (such as the `titleI18nKey` of its components), in
 * the language of the request that the application supports best
 */
export function getLocalizer(applicationKey: string, acceptLanguage: string | undefined): Localize {
  const localizer = bean.getLocalizer(applicationKey, acceptLanguage ?? null);

  return (key, defaultValue) => localizer.localize(key ?? null, defaultValue);
}

/**
 * Lists the parts of an application that have an icon, by part key
 */
export function getPartIcons(applicationKey: string): Record<string, IconInfo> {
  return __.toNativeObject(bean.getPartIcons(applicationKey)) as Record<string, IconInfo>;
}

/**
 * Lists the layouts or pages of an application that have an icon (an SVG or PNG file with the name of the component,
 * in its directory), by component key. XP itself does not read the icons of layouts and pages.
 */
export function getComponentIcons(applicationKey: string, type: FileIconComponentType): Record<string, IconInfo> {
  return __.toNativeObject(bean.getComponentIcons(applicationKey, type)) as Record<string, IconInfo>;
}

/**
 * Returns the icon of a layout or page, or undefined if it has none
 */
export function getComponentIcon(type: FileIconComponentType, componentKey: string): SchemaIcon | undefined {
  return toSchemaIcon(bean.getComponentIcon(type, componentKey));
}

/**
 * Returns the icon of a part, or undefined if it has none
 */
export function getPartIcon(partKey: string): SchemaIcon | undefined {
  return toSchemaIcon(bean.getPartIcon(partKey));
}

/**
 * Returns the localized title and the icon of a content type, in the language of the request that the content type's
 * application supports best. Returns undefined if the content type does not exist.
 */
export function getContentType(
  contentTypeName: string,
  acceptLanguage: string | undefined,
): ContentTypeInfo | undefined {
  const contentType = bean.getContentType(contentTypeName, acceptLanguage ?? null);

  return contentType ? (__.toNativeObject(contentType) as ContentTypeInfo) : undefined;
}

/**
 * Returns the icon of a content type (its own, or the one of the closest super type), or undefined if it has none
 */
export function getContentTypeIcon(contentTypeName: string): SchemaIcon | undefined {
  return toSchemaIcon(bean.getContentTypeIcon(contentTypeName));
}

/**
 * Returns the icons of the form fragments with the names that have one, by name. The blocks of the blocks library
 * have a form fragment with the same name (e.g. "my.app:blocks-map"), which can have an icon.
 */
export function getFormFragmentIcons(formFragmentNames: string[]): Record<string, IconInfo> {
  return fromEntries(
    formFragmentNames
      .map((name): [string, IconInfo] | undefined => {
        const icon = bean.getFormFragmentIconInfo(name);
        return icon ? [name, __.toNativeObject(icon) as IconInfo] : undefined;
      })
      .filter(notNullOrUndefined),
  );
}

/**
 * Returns the icon of a form fragment, or undefined if it does not exist or has no icon
 */
export function getFormFragmentIcon(formFragmentName: string): SchemaIcon | undefined {
  return toSchemaIcon(bean.getFormFragmentIcon(formFragmentName));
}

function toSchemaIcon(icon: JavaSchemaIcon | null): SchemaIcon | undefined {
  return icon ? { mimeType: icon.mimeType(), data: icon.data() } : undefined;
}
