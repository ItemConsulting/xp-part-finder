import type { Meta, StoryObj } from "@storybook/server";
import type { ComponentList } from "../../extensions/part-finder/part-finder.freemarker";
import id from "./navigation.ftlh";

export default {
  title: "Components/Navigation",
  parameters: {
    server: {
      id,
      params: {
        template: `
          [#import "/admin/views/navigation/navigation.ftlh" as Navigation]
          [@Navigation.render itemLists=itemLists currentItemKey=currentItemKey currentItemType=currentItemType /]
        `,
      },
    },
  },
} satisfies Meta;

export const navigation: StoryObj<ComponentList> = {
  args: {
    currentItemKey: "no.item.starter:article-header",
    currentItemType: "PART",
    itemLists: [
      {
        title: "Parts",
        items: [
          {
            key: "no.item.starter:article-header",
            displayName: "Article header",
            type: "PART",
            docCount: 3,
            url: "#",
          },
          {
            key: "no.item.starter:blocks-view",
            displayName: "Blocks",
            type: "PART",
            docCount: 1,
            url: "#",
          },
          {
            key: "no.item.starter:old-teaser",
            displayName: "old-teaser",
            type: "PART",
            docCount: 1,
            url: "#",
            warningKey: "part-finder.missing-schema",
          },
          {
            key: "no.item.starter:contact-form",
            displayName: "Contact form",
            iconUrl: "/images/icon.svg",
            iconColorable: false,
            type: "PART",
            docCount: 2,
            url: "#",
          },
          {
            key: "no.item.starter:event-list",
            displayName: "Upcoming events with a long title that does not fit",
            type: "PART",
            docCount: 3,
            url: "#",
          },
        ],
      },
      {
        title: "Layouts",
        items: [
          {
            key: "no.item.starter:layout-1-col",
            displayName: "One column",
            type: "LAYOUT",
            docCount: 1,
            url: "#",
          },
          {
            key: "no.item.starter:layout-2-col",
            displayName: "Two columns",
            type: "LAYOUT",
            docCount: 0,
            url: "#",
          },
        ],
      },
      {
        title: "Pages",
        items: [
          {
            key: "no.item.starter:default",
            displayName: "Default page",
            type: "PAGE",
            docCount: 22,
            url: "#",
          },
        ],
      },
      {
        title: "Blocks",
        items: [
          {
            key: "no.item.starter:blocks-cards",
            displayName: "Cards",
            type: "BLOCK",
            docCount: 4,
            url: "#",
          },
          {
            key: "no.item.starter:blocks-legacy",
            displayName: "blocks-legacy",
            type: "BLOCK",
            docCount: 1,
            url: "#",
            warningKey: "part-finder.missing-schema",
          },
          {
            key: "no.item.starter:blocks-map",
            displayName: "Map",
            iconUrl: "/images/icon.svg",
            iconColorable: false,
            type: "BLOCK",
            docCount: 0,
            url: "#",
          },
          {
            key: "no.item.starter:blocks-text",
            displayName: "Text",
            type: "BLOCK",
            docCount: 12,
            url: "#",
          },
        ],
      },
    ],
  },
};
