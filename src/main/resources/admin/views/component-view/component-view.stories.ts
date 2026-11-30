import type { Meta, StoryObj } from "@storybook/server";
import type { ComponentViewParams } from "./component-view.freemarker";
import id from "./component-view.ftlh";

export default {
  title: "Components/Component View",
  parameters: {
    server: {
      id,
    },
  },
} satisfies Meta<ComponentViewParams>;

const componentArticleHeader: ComponentViewParams["currentItem"] = {
  key: "no.item.starter:article-header",
  displayName: "Article header",
  headings: {
    displayName: {
      text: "Display name",
      name: "displayName",
      url: "#",
    },
    _path: {
      text: "Path",
      name: "_path",
      sortDirection: "ascending",
      url: "#",
    },
    type: {
      text: "Type",
      name: "type",
      url: "#",
    },
  },
  contents: [
    {
      url: "#",
      displayName: "Article",
      _path: "/mypage/_templates/article",
      type: "portal:page-template",
      typeTitle: "Page template",
      iconUrl: "/images/icon.svg",
      iconColorable: false,
    },
    {
      url: "#",
      displayName: "Why we build our websites with Enonic XP and server-side rendering",
      _path: "/mypage/news/2026/why-we-build-our-websites-with-enonic-xp-and-server-side-rendering",
      type: "no.item.starter:article",
      typeTitle: "Article",
    },
    {
      url: "#",
      displayName: "About us",
      _path: "/mypage/about-us",
      type: "no.item.starter:landing-page",
      typeTitle: "Landing page",
    },
  ],
};

export const componentView: StoryObj<ComponentViewParams> = {
  args: {
    currentItem: componentArticleHeader,
  },
};

export const notUsed: StoryObj<ComponentViewParams> = {
  args: {
    currentItem: componentArticleHeader && { ...componentArticleHeader, contents: [] },
  },
};
