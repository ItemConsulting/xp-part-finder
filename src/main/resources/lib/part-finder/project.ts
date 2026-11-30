import type { PrincipalKey } from "@enonic-types/core";
import { forceArray } from "/lib/part-finder/utils";
import { get as getContext } from "/lib/xp/context";
import { connect, type RepoConnection } from "/lib/xp/node";
import { get as getProjectById, type Project } from "/lib/xp/project";

/**
 * Project ids only contain lowercase letters, digits, "-" and "_"
 */
const PROJECT_ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

/**
 * Returns the project that is selected in Content Studio (passed in the "project" parameter), or undefined if it does
 * not exist or the current user can not read it
 */
export function getProject(projectId: string | undefined): Project | undefined {
  return projectId && PROJECT_ID_PATTERN.test(projectId) ? (getProjectById({ id: projectId }) ?? undefined) : undefined;
}

export function getRepoId(projectId: string): string {
  return `com.enonic.cms.${projectId}`;
}

/**
 * Connects to the draft branch of a project, as the current user (with the principals of the current context), or
 * with the given principals
 */
export function connectToProject(
  projectId: string,
  principals: PrincipalKey[] = forceArray(getContext().authInfo?.principals),
): RepoConnection {
  return connect({
    repoId: getRepoId(projectId),
    branch: "draft",
    principals,
  });
}
