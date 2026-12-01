import { origin, repo, repoFile } from './site';

/** Whether a path is the site's own copy of the guides' text for agents, which the guide Worker writes. */
export const isLlmsPath = (pathname: string) =>
  pathname === '/llms.txt' || pathname === '/llms-full.txt';

/** Where the guide Worker serves a `llms` file: `llms.txt` at its root, the rest under `/guide`. */
export const llmsWorkerPath = (pathname: string) =>
  pathname === '/llms.txt' ? pathname : `/guide${pathname}`;

/**
 * A `llms` file as the site serves it, its links to the guide Worker's copies of ci-doctor's files
 * pointed at the files on GitHub, but `llms-full.txt`, which stays here.
 */
export const llmsOnGitHub = (text: string) =>
  text
    .replaceAll(`${origin}/guide/llms-full.txt`, `${origin}/llms-full.txt`)
    .replaceAll(`${origin}/guide/`, `${repo}/blob/main/`);

/**
 * Where an address of the docs this site once drew lands on GitHub, or undefined for any other
 * path: `/docs/…` and `/guide/…`, which the skills and agents' prompts still name. A folder, with
 * its slash, goes to the folder, a file without an extension to its Markdown, and `llms-full.txt`
 * to its address here.
 */
export const docsOnGitHub = (pathname: string) => {
  const match = /^\/(?:docs|guide)(?:\/(.*))?$/.exec(pathname);
  if (match === null) return undefined;

  const path = (match[1] ?? '').replace(/(^|\/)index\.html$/, '$1');
  if (path === 'llms-full.txt') return `${origin}/llms-full.txt`;

  if (path === '') return repo;

  if (path.endsWith('/')) return `${repo}/tree/main/${path.slice(0, -1)}`;

  const name = path.slice(path.lastIndexOf('/') + 1);

  return repoFile(name.includes('.') ? path : `${path}.md`);
};
