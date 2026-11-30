import { connectToProject } from "/lib/part-finder/project";
import type { Aggregations } from "/lib/xp/node";

/**
 * Returns the keys of the applications that are added to a site in the project, with a single aggregation query.
 *
 * XP indexes the keys in lowercase, so the returned keys are lowercased.
 */
export function querySiteApplicationKeys(projectId: string): string[] {
  const aggregations = {
    applications: {
      terms: {
        field: "data.siteConfig.applicationKey",
        size: 1000,
      },
    },
  } satisfies Aggregations;

  return connectToProject(projectId, ["role:system.admin"])
    .query<typeof aggregations>({
      count: 0,
      aggregations,
      filters: {
        hasValue: {
          field: "type",
          values: ["portal:site"],
        },
      },
    })
    .aggregations.applications.buckets.map((bucket) => bucket.key.toLowerCase());
}
