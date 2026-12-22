import { groupBy } from '@ref0/ui/lib';

import type { GraphFlag, JobNode, JobsGraph } from './graphs-data';
import { longestPaths, reduced } from './graphs-dag';

/** A box of the CI jobs graph: one job, or the legs of a matrix folded into one. */
export interface JobUnit {
  readonly id: string;
  /** Its name as drawn, without its count of legs. */
  readonly name: string;
  readonly legs: ReadonlyArray<JobNode>;
  readonly onChain: boolean;
  readonly flagged: boolean;
}

/** A need between two boxes, the needed one first, and whether it's a link of the chain. */
export interface UnitLink {
  readonly from: string;
  readonly to: string;
  readonly onChain: boolean;
}

/** The jobs graph as boxes: each job or matrix, the needs between them, and how many jobs. */
export interface JobUnits {
  readonly units: ReadonlyArray<JobUnit>;
  readonly links: ReadonlyArray<UnitLink>;
  readonly jobs: number;
}

/** A name or a key as lowercase words joined by dashes, so `config_workflow` is `Config Workflow`. */
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** When a job ended in its run, in minutes: its wait on its needs, its queue and its work. */
const endOf = (job: JobNode) => (job.blockedMin ?? 0) + (job.queueMin ?? 0) + (job.workMin ?? 0);

/** How much later than a job's start a need may seem to end, as medians of several runs are. */
const slack = (minutes: number) => Math.max(0.3, minutes * 0.05);

/** Whether a need could have held a job up: it ended by the time the job could start. */
const endsBefore = (need: JobNode, job: JobNode) =>
  job.blockedMin === undefined || endOf(need) <= job.blockedMin + slack(job.blockedMin);

/**
 * The jobs a `needs` key names by itself, and whether that's a guess: the job of that name, one
 * whose name reads as the key, or a reusable workflow's jobs, `<key> / …`, the one its
 * `<caller>/<job>@<name>` form names where it says.
 */
const namedBy = (key: string, jobs: ReadonlyArray<JobNode>) => {
  const exact = jobs.filter((job) => job.id === key || slug(job.id) === slug(key));
  if (exact.length > 0) return { ids: exact.map((job) => job.id), guess: false };

  const [path = key, caller] = key.split('@');
  const [outer = path, inner] = path.split('/');
  const called = jobs.filter((job) => job.id.startsWith(`${caller ?? outer} / `));
  const named = called.filter((job) => slug(job.id.split(' / ')[1] ?? '') === slug(inner ?? ''));
  if (named.length > 0) return { ids: named.map((job) => job.id), guess: false };

  return { ids: called.map((job) => job.id), guess: inner !== undefined };
};

/**
 * The jobs a key's words all appear in, such as `linux-build` in "Build Tests on Linux", and of
 * those, the ones that ended nearest when the jobs needing it could start.
 */
const wordsMatch = (key: string, jobs: ReadonlyArray<JobNode>) => {
  const wanted = slug(key).split('-');
  const needing = jobs.filter((job) => (job.needs ?? []).includes(key));
  const found = jobs.filter((job) => {
    const has = new Set(slug(job.id).split('-'));

    return !needing.includes(job) && wanted.every((word) => has.has(word));
  });
  if (found.length < 2) return found.map((job) => job.id);

  const start = Math.min(...needing.flatMap((job) => job.blockedMin ?? []));
  const timed = found.filter((job) => endOf(job) <= start + slack(start));
  const nearest = Math.min(...timed.map((job) => start - endOf(job)));

  return timed.flatMap((job) => (start - endOf(job) - nearest <= 0.05 ? [job.id] : []));
};

/**
 * A job and the matrix's other legs a key names with it: those needing just what it needs, with
 * one of the key's words in their names, as `e2e-tests` names every "… e2e tests (WP 7.0)".
 */
const siblingsOf = (key: string, job: JobNode | undefined, jobs: ReadonlyArray<JobNode>) => {
  const needs = [...(job?.needs ?? [])].toSorted().join('\u0000');
  const words = slug(key)
    .split('-')
    .filter((word) => word.length > 2);

  return jobs.flatMap((other) => {
    const same = [...(other.needs ?? [])].toSorted().join('\u0000') === needs;
    const named = slug(other.id)
      .split('-')
      .some((word) => words.includes(word));

    return other === job || (needs !== '' && same && named) ? [other.id] : [];
  });
};

interface MatchedJobs {
  readonly ids: ReadonlyArray<string>;
  readonly guess: boolean;
}

/**
 * Each job's needs, as the jobs they are: a workflow's `needs` names job keys, not the names its
 * runs show, so each key is matched to jobs by name, then by the chain (a chain's job waits on the
 * one before it, and that one's matrix with it), then by its words. A key nothing matches, such as a job not sampled, is left out.
 */
export const needsOf = (jobs: ReadonlyArray<JobNode>, chain: ReadonlyArray<string>) => {
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const keys = [...new Set(jobs.flatMap((job) => job.needs ?? []))];
  const matched = new Map<string, MatchedJobs>();

  for (const key of keys) {
    const named = namedBy(key, jobs);
    if (named.ids.length > 0) matched.set(key, named);
  }

  for (const [i, id] of chain.slice(1).entries()) {
    const before = chain[i] ?? '';
    const needs = byId.get(id)?.needs ?? [];
    const open = needs.filter((key) => !matched.has(key));
    const waits = needs.some((key) => matched.get(key)?.ids.includes(before) === true);
    const [key] = open;
    if (key !== undefined && open.length === 1 && !waits && byId.has(before))
      matched.set(key, { ids: siblingsOf(key, byId.get(before), jobs), guess: false });
  }

  for (const key of keys) {
    const found = matched.has(key) ? [] : wordsMatch(key, jobs);
    if (found.length > 0) matched.set(key, { ids: found, guess: false });
  }

  return new Map(
    jobs.map((job) => [
      job.id,
      [
        ...new Set(
          (job.needs ?? []).flatMap((key) => {
            const { ids = [], guess = false } = matched.get(key) ?? {};

            return ids.flatMap((id) => {
              const need = byId.get(id);
              if (need === undefined || id === job.id) return [];

              return guess && !endsBefore(need, job) ? [] : [id];
            });
          }),
        ),
      ],
    ]),
  );
};

/** Whether a flag names a job: by its name, or a matrix's name up to its "…". */
export const namesJob = (flag: GraphFlag, job: string) => {
  if (flag.kind === 'hidden-wait') return flag.subject.split(', ').includes(job);

  if (flag.kind !== 'top-blocker') return false;

  return flag.subject.endsWith('…')
    ? job.startsWith(flag.subject.slice(0, -1).trimEnd())
    : job === flag.subject;
};

/** A matrix leg's name split into the job's and its values: `test (linux, 1)`. */
const legOf = (id: string) => {
  const match = /^(.*\S) \(([^()]*)\)$/.exec(id);

  return match === null
    ? { base: id, values: [] }
    : { base: match[1] ?? id, values: (match[2] ?? '').split(', ') };
};

/** The values every leg shares, from the first, as `linux` in `(linux, 1)` and `(linux, 2)`. */
const sharedValues = (legs: ReadonlyArray<ReadonlyArray<string>>) => {
  const [first = []] = legs;
  const shared = first.findIndex((value, i) => legs.some((values) => values[i] !== value));

  return first.slice(0, shared === -1 ? first.length : shared);
};

/** The words two names start with, whole, as "E2E: Build" in two "E2E: Build …" jobs. */
const sharedWords = (names: ReadonlyArray<string>) => {
  const split = names.map((name) => name.split(' '));
  const [first = []] = split;
  const shared = first.findIndex((word, i) => split.some((words) => words[i] !== word));

  return first.slice(0, shared === -1 ? first.length : shared).join(' ');
};

/** How many of its words have a letter or digit, so "linux-x64 / nn-test" has two. */
const wordCount = (text: string) => text.split(' ').filter((word) => /[a-z0-9]/i.test(word)).length;

/** A name's start up to its `count`th word with a letter or digit, its separators kept. */
const leadingWords = (name: string, count: number) => {
  const words = name.split(' ');
  const end = words.findIndex((_, i) => wordCount(words.slice(0, i + 1).join(' ')) >= count);

  return end === -1 ? name : words.slice(0, end + 1).join(' ');
};

/**
 * The start reusable workflows' callers share, cut back to a whole word where it splits one:
 * `linux-` for `linux-x64` and `linux-arm64`.
 */
const sharedStart = (names: ReadonlyArray<string>) => {
  const [first = ''] = names;
  let length = 0;

  while (length < first.length && names.every((name) => name[length] === first[length]))
    length += 1;

  const splits = names.some((name) => /[a-z0-9]/i.test(name[length] ?? ''));
  const start = first.slice(0, length);

  return splits && /[a-z0-9]$/i.test(start) ? start.replace(/[a-z0-9]+$/i, '') : start;
};

/** A box being folded: its name and its legs. */
interface Fold {
  readonly name: string;
  readonly legs: ReadonlyArray<JobNode>;
}

/**
 * One layer's jobs folded, each group needing the same boxes: a matrix's legs, `test (linux, 1)`
 * to `test (linux, ×3)`; then single jobs whose names share two words or more, `E2E: Build …`;
 * then a reusable workflow's jobs called alike by callers named alike, `linux-… / build`, unless
 * one is on the chain.
 */
const foldLayer = (
  jobs: ReadonlyArray<JobNode>,
  needing: (job: JobNode) => string,
  chain: ReadonlySet<string>,
): ReadonlyArray<Fold> => {
  const matrices = groupBy(jobs, (job) => `${needing(job)}\u0000${legOf(job.id).base}`).map(
    ([, legs]): Fold => {
      const [first] = legs;
      const base = legOf(first?.id ?? '').base;
      const shared = sharedValues(legs.map((leg) => legOf(leg.id).values));

      return legs.length === 1
        ? { name: first?.id ?? '', legs }
        : { name: shared.length > 0 ? `${base} (${shared.join(', ')})` : base, legs };
    },
  );
  const worded = groupBy(matrices, (fold) => {
    const two = leadingWords(fold.name, 2);

    return fold.legs.length === 1 && wordCount(two) >= 2
      ? `${needing(fold.legs[0] ?? { id: '' })}\u0000${two}`
      : `\u0001${fold.name}`;
  }).flatMap(([, folds]): ReadonlyArray<Fold> => {
    const shared = sharedWords(folds.map((fold) => fold.name));

    return folds.length === 1 || wordCount(shared) < 2
      ? folds
      : [{ name: `${shared} …`, legs: folds.flatMap((fold) => fold.legs) }];
  });

  return groupBy(worded, (fold) => {
    const [caller, ...tail] = fold.name.split(' / ');
    const onChain = fold.legs.some((leg) => chain.has(leg.id));

    return tail.length === 0 || onChain || caller === undefined
      ? `\u0001${fold.name}`
      : `${needing(fold.legs[0] ?? { id: '' })}\u0000${caller.split(/[-_ ]/)[0]}\u0000${tail.join(' / ')}`;
  }).flatMap(([, callers]): ReadonlyArray<Fold> => {
    const [first = { name: '', legs: [] }] = callers;
    const tail = first.name.split(' / ').slice(1).join(' / ');
    const start = sharedStart(callers.map((fold) => fold.name.split(' / ')[0] ?? ''));

    return callers.length === 1 || !/[a-z0-9]/i.test(start)
      ? callers
      : [{ name: `${start}… / ${tail}`, legs: callers.flatMap((fold) => fold.legs) }];
  });
};

/**
 * A name without a reusable workflow's repeated parts: `macos-x64 / test / test` drawn once, and
 * `linux-gn-check / gn-check` as `linux-gn-check`.
 */
export const shortName = (name: string) => {
  const parts = name.split(' / ');

  return parts
    .filter((part, i) => {
      const next = (parts[i + 1] ?? '').toLowerCase();
      const before = (parts[i - 1] ?? '').toLowerCase();
      const here = part.toLowerCase();
      const repeated = next === here || next.startsWith(`${here} (`);

      return !repeated && (i === 0 || before === here || !before.endsWith(here) || /\(/.test(here));
    })
    .join(' / ');
};

/**
 * The jobs graph as boxes, top down: each job's needs matched to jobs, any a longer path implies
 * dropped, then each layer's matrices folded. The chain's jobs are always drawn, sampled or not,
 * and its links kept.
 */
export const jobUnits = (graph: JobsGraph | null | undefined): JobUnits => {
  const chain = graph?.chain ?? [];
  const sampled = graph?.nodes ?? [];
  const known = new Set(sampled.map((job) => job.id));
  const jobs = [...sampled, ...chain.flatMap((id) => (known.has(id) ? [] : [{ id }]))];
  const onChain = new Set(chain);
  const flags = graph?.flags ?? [];

  const needs = needsOf(jobs, chain);
  const edges = jobs.flatMap((job) =>
    (needs.get(job.id) ?? []).map((need) => ({ from: need, to: job.id })),
  );
  const kept = reduced(edges);
  const below = new Map<string, Array<string>>();

  for (const edge of kept) below.set(edge.to, [...(below.get(edge.to) ?? []), edge.from]);

  const layer = longestPaths(
    jobs.map((job) => job.id),
    kept,
  );
  const depth = Math.max(0, ...layer.values());
  const unitOf = new Map<string, string>();
  const units: Array<JobUnit> = [];

  for (let l = 0; l <= depth; l += 1) {
    const here = jobs.filter((job) => (layer.get(job.id) ?? 0) === l);
    const needing = (job: JobNode) =>
      [...new Set((below.get(job.id) ?? []).map((id) => unitOf.get(id) ?? id))]
        .toSorted()
        .join('\u0000');

    for (const fold of foldLayer(here, needing, onChain)) {
      const id = fold.legs[0]?.id ?? fold.name;

      for (const leg of fold.legs) unitOf.set(leg.id, id);

      units.push({
        id,
        name: fold.name,
        legs: fold.legs,
        onChain: fold.legs.some((leg) => onChain.has(leg.id)),
        flagged: fold.legs.some((leg) => flags.some((flag) => namesJob(flag, leg.id))),
      });
    }
  }

  const chainLinks = chain.slice(1).map((to, i) => ({
    from: unitOf.get(chain[i] ?? '') ?? '',
    to: unitOf.get(to) ?? '',
    onChain: true,
  }));
  const links = [
    ...chainLinks,
    ...kept.map((edge) => ({
      from: unitOf.get(edge.from) ?? '',
      to: unitOf.get(edge.to) ?? '',
      onChain: false,
    })),
  ];
  const seen = new Set<string>();

  return {
    units,
    links: links.flatMap((link) => {
      const key = `${link.from}\u0000${link.to}`;
      if (link.from === link.to || seen.has(key)) return [];

      seen.add(key);

      return [link];
    }),
    jobs: jobs.length,
  };
};
