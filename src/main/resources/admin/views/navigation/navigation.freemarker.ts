export type ComponentNavLinkList = {
  title: string;
  items: ComponentNavLink[];
};

export type ComponentNavLink = {
  key: string;
  displayName: string;
  iconUrl?: string;
  iconColorable?: boolean;
  type: string;
  url: string;
  docCount: number;
  warningKey?: string;
};
