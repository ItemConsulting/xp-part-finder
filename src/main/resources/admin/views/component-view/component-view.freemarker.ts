export type ComponentView = {
  key: string;
  displayName: string;
  /**
   * The content in the selected project that uses the component
   */
  contents: Usage[];
  /**
   * The headings (with sort links) for the fields the usages can be sorted by
   */
  headings: Record<SortField, Heading>;
};

export type SortField = "displayName" | "_path" | "type";

export type AriaSortDirection = "ascending" | "descending";

export type Heading = {
  text: string;
  name: string;
  url: string;
  sortDirection?: AriaSortDirection;
};

export type ComponentViewParams = {
  locale: string;
  currentItem?: ComponentView;
};

export type Usage = {
  /* Using underscore to match with database key for sorting */
  _path: string;
  url: string;
  displayName: string;
  type: string;
  typeTitle: string;
  iconUrl?: string;
  iconColorable?: boolean;
};
