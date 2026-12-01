/** A GitHub owner: letters, digits and dashes, up to 39. */
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/** A GitHub repo name: letters, digits, dots, dashes and underscores, up to 100. */
const NAME = /^[A-Za-z0-9._-]{1,100}$/;

/**
 * The `owner/repo` a visitor typed or pasted, from "owner/repo", "github.com/owner/repo" or a full
 * URL with a path, query or `.git` after it; undefined where it names no repo.
 */
export const repoOf = (typed: string): string | undefined => {
  const path = typed
    .trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '')
    .replace(/[?#].*$/, '');
  const [owner, name] = path.split('/');
  const repo = name?.replace(/\.git$/, '');
  if (owner === undefined || repo === undefined || !OWNER.test(owner) || !NAME.test(repo))
    return undefined;

  return `${owner}/${repo}`;
};
