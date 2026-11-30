import type { ComponentNavLinkList } from "/admin/views/navigation/navigation.freemarker";

export type ComponentList = {
  itemLists: ComponentNavLinkList[];
  currentItemKey?: string;
  currentItemType?: string;
  currentAppKey?: string;
};

export type PartFinderWidget = {
  /**
   * URL of the "_static" sub path of the extension, which serves the files in assets/
   */
  staticUrl: string;
  /**
   * URL that the Part finder is loaded from, into its Turbo Frame
   */
  partFinderUrl: string;
};
