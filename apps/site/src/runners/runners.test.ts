import { describe, expect, it } from 'vite-plus/test';

import { FEATURES, PROVIDERS } from './catalogue';
import {
  answerTo,
  bestOf,
  billedWords,
  countsOf,
  GITHUB,
  inOrder,
  isRunnersPath,
  leftWith,
  MAX_PICKED,
  meeting,
  meets,
  needGroups,
  needs,
  needsOf,
  perMinuteWords,
  picksOf,
  reposOn,
  REPOS_SHOWN,
  runnerById,
  runnerPathId,
  runners,
  sortAfter,
  sortOf,
  type StoredUse,
  usesBy,
  viewOf,
} from './runners';

const named = (id: string) => {
  const runner = runnerById(id);
  if (runner === undefined) throw new Error(`no provider ${id}`);

  return runner;
};

const use = (repo: string, rest: Partial<StoredUse> = {}): StoredUse => ({
  repo,
  score: 80,
  name: null,
  label: null,
  minutesShare: null,
  queueP50Sec: null,
  queueP90Sec: null,
  ...rest,
});

describe('the providers', () => {
  it('are GitHub and every provider in the catalogue, each with its answers', () => {
    expect(runners.map(({ name }) => name).toSorted()).toEqual(
      [GITHUB, ...PROVIDERS.map(({ name }) => name)].toSorted(),
    );
    expect(Object.keys(FEATURES).toSorted()).toEqual(runners.map(({ name }) => name).toSorted());
  });

  it('run cheapest first, GitHub among them, those with no list price last', () => {
    const prices = runners.map(({ usdAt4 }) => usdAt4 ?? Infinity);

    expect(prices).toEqual(prices.toSorted((a, b) => a - b));
    expect(prices.at(-1)).toBe(Infinity);
  });

  it('each have an id of their own that a path can hold', () => {
    const ids = runners.map(({ id }) => id);

    expect(new Set(ids).size).toBe(ids.length);

    for (const id of ids) expect(runnerPathId(`/runners/${id}`)).toBe(id);
    expect(named('run-cloud').name).toBe('Run Cloud');
    expect(named('monk-ci').name).toBe('Monk CI');
  });

  it.each([
    ['github', 0.012],
    ['checklane', 0.004],
    ['blacksmith', 0.008],
    ['namespace', 0.004],
    ['depot', 0.012],
    ['ubicloud', 0.004],
    ['bitrise', null],
  ])('%s costs %s a minute at 4 vCPUs of Linux', (id, usd) => {
    expect(named(id).usdAt4).toBe(usd);
  });

  it('show an arm64-only provider’s Linux prices as arm64’s', () => {
    const flamewill = named('flamewill');

    expect(flamewill.armOnly).toBe(true);
    expect(flamewill.runs).toMatchObject({ linux: false, linuxArm: true });
    expect(new Set(flamewill.prices.map(({ system }) => system))).toEqual(new Set(['linuxArm']));
  });

  it('list Namespace’s unit, its shapes with units of their own, and what Windows doubles', () => {
    const lines = named('namespace').prices;

    expect(lines).toContainEqual({
      system: 'linux',
      size: 'a vCPU with 2 GB',
      vcpus: 1,
      label: undefined,
      usd: 0.001,
    });
    expect(lines).toContainEqual({
      system: 'macos',
      size: '6 vCPUs, 14 GB',
      vcpus: 6,
      label: undefined,
      usd: 0.06,
    });
    expect(lines.find(({ system }) => system === 'windows')?.usd).toBe(0.002);
  });

  it('list GitHub’s own runners by the labels GitHub documents', () => {
    const lines = named('github').prices;

    expect(lines.find(({ label }) => label === 'ubuntu-latest')?.usd).toBe(0.006);
    expect(lines.find(({ label }) => label === 'macos-latest')?.system).toBe('macos');
    expect(lines.every(({ usd }) => usd !== null)).toBe(true);
  });

  it('say how each bills, where its pages do', () => {
    expect(billedWords(named('checklane'))).toBe('per second');
    expect(billedWords(named('blacksmith'))).toBe('per minute');
    expect(billedWords(named('namespace'))).toBe('per minute, 15 s grace');
    expect(billedWords(named('monk-ci'))).toBeUndefined();
  });
});

describe('a provider’s answers', () => {
  it('are yes, no, soon, a cap or an alert, and unknown where its pages don’t say', () => {
    expect(named('checklane').answers).toMatchObject({
      dockerLayerCache: 'soon',
      persistentDisks: 'soon',
      cacheBackend: 'yes',
      spendLimit: 'cap',
      mcp: 'yes',
      staticIps: 'unknown',
    });
    expect(named('blacksmith').answers).toMatchObject({
      dockerLayerCache: 'yes',
      spendLimit: 'alert',
    });
    expect(named('github').answers).toMatchObject({ persistentDisks: 'no', ownCloud: 'no' });
  });

  it('meet a need only where they say yes', () => {
    expect(meets(named('blacksmith'), 'docker')).toBe(true);
    // Coming soon isn't there yet, and pages that don't say aren't a yes.
    expect(meets(named('checklane'), 'docker')).toBe(false);
    expect(meets(named('checklane'), 'ips')).toBe(false);
    expect(meets(named('checklane'), 'second')).toBe(true);
    expect(meets(named('checklane'), 'cap')).toBe(true);
    // An alert stops no job.
    expect(meets(named('blacksmith'), 'cap')).toBe(false);
    expect(meets(named('blacksmith'), 'macos')).toBe(true);
    expect(meets(named('checklane'), 'macos')).toBe(false);
    expect(meets(named('flamewill'), 'arm64')).toBe(true);
  });
});

describe('the needs', () => {
  it('are each in one of the table’s groups, every group with one', () => {
    expect(new Set(needs.map(({ group }) => group))).toEqual(
      new Set(needGroups.map(({ key }) => key)),
    );
    expect(new Set(needs.map(({ key }) => key)).size).toBe(needs.length);
  });

  it('answer for a system as the provider’s pages do', () => {
    expect(answerTo(named('github'), 'macos')).toBe('yes');
    expect(answerTo(named('checklane'), 'macos')).toBe('no');
    expect(answerTo(named('homemade'), 'macos')).toBe('unknown');
    expect(answerTo(named('github'), 'second')).toBe('no');
    expect(answerTo(named('monk-ci'), 'second')).toBe('unknown');
  });

  it('keep the providers that meet every one asked', () => {
    expect(meeting([])).toEqual(runners);

    const both = meeting(['macos', 'docker']).map(({ id }) => id);
    expect(both).toContain('blacksmith');
    expect(both).not.toContain('checklane');
    expect(both).not.toContain('github');
  });

  it('say how many providers each would leave, with what’s asked already', () => {
    const none = leftWith([]);
    expect(none.get('macos')).toBe(meeting(['macos']).length);
    expect(none.get('second')).toBe(meeting(['second']).length);

    const withMac = leftWith(['macos']);
    expect(withMac.get('macos')).toBe(meeting(['macos']).length);
    expect(withMac.get('docker')).toBe(meeting(['macos', 'docker']).length);
    expect(withMac.get('docker')).toBeLessThan(none.get('docker') ?? 0);
  });
});

describe('the needs in a query', () => {
  it('are the ones it names, in the filters’ order, anything else dropped', () => {
    expect(needsOf('macos,arm64,nope')).toEqual(['arm64', 'macos']);
    expect(needsOf(undefined)).toEqual([]);
    expect(viewOf({ need: 'macos,arm64,nope' })).toEqual({ need: 'arm64,macos' });
    expect(viewOf({ need: 'nope' })).toEqual({});
    expect(viewOf({})).toEqual({});
  });

  it('are none for a value that isn’t text', () => {
    expect(viewOf({ need: 3 })).toEqual({});
    expect(viewOf({ need: ['macos'] })).toEqual({});
    expect(viewOf({ need: { macos: true } })).toEqual({});
  });
});

describe('the table’s order', () => {
  const counts = { Blacksmith: 20, GitHub: 658, Namespace: 7 };
  const ids = (sort: Parameters<typeof inOrder>[1]) =>
    inOrder(runners, sort, counts).map(({ id }) => id);

  it('is a query’s, the cheapest first for anything else, and left out of the query then', () => {
    expect(sortOf('repos')).toBe('repos');
    expect(sortOf('-name')).toBe('-name');
    expect(sortOf('cheapest')).toBe('price');
    expect(sortOf(undefined)).toBe('price');
    expect(viewOf({ sort: 'repos' })).toEqual({ sort: 'repos' });
    expect(viewOf({ sort: 'price' })).toEqual({});
    expect(viewOf({ sort: ['repos'] })).toEqual({});
    expect(viewOf({ need: 'macos', sort: '-price' })).toEqual({ need: 'macos', sort: '-price' });
  });

  it('turns round when a head is pressed twice', () => {
    expect(sortAfter('price', 'price')).toBe('-price');
    expect(sortAfter('-price', 'price')).toBe('price');
    expect(sortAfter('price', 'repos')).toBe('repos');
    expect(sortAfter('repos', 'repos')).toBe('-repos');
    expect(sortAfter('-repos', 'name')).toBe('name');
  });

  it('puts GitHub’s own where its price falls, and is the catalogue’s', () => {
    const github = runnerById('github')?.usdAt4 ?? Infinity;
    const before = ids('price').slice(0, ids('price').indexOf('github'));

    expect(ids('price')).toEqual(runners.map(({ id }) => id));
    expect(before.length).toBeGreaterThan(0);
    expect(before.every((id) => (named(id).usdAt4 ?? Infinity) <= github)).toBe(true);
  });

  it('keeps a provider with no list price last, the dearest first too', () => {
    const dearest = ids('-price');
    const unpriced = runners.filter(({ usdAt4 }) => usdAt4 === null).map(({ id }) => id);

    expect(unpriced.length).toBeGreaterThan(0);
    expect(dearest.slice(-unpriced.length).toSorted()).toEqual(unpriced.toSorted());
    expect(named(dearest[0] ?? '').usdAt4).toBe(
      Math.max(...runners.map(({ usdAt4 }) => usdAt4 ?? 0)),
    );
  });

  it('puts the most scored repos first, and the fewest', () => {
    expect(ids('repos').slice(0, 3)).toEqual(['github', 'blacksmith', 'namespace']);
    expect(ids('-repos').slice(-3)).toEqual(['namespace', 'blacksmith', 'github']);
  });

  it('goes by name', () => {
    const names = inOrder(runners, 'name', counts).map(({ name }) => name);

    expect(names).toEqual(names.toSorted((a, b) => a.localeCompare(b)));
    expect(ids('-name')).toEqual(ids('name').toReversed());
  });
});

describe('the providers picked to compare', () => {
  it('are a query’s known ids, once each, in the catalogue’s order, four at most', () => {
    expect(picksOf('github,depot,nope,github')).toEqual(['depot', 'github']);
    expect(picksOf(runners.map(({ id }) => id).join(','))).toHaveLength(MAX_PICKED);
    expect(picksOf(undefined)).toEqual([]);
  });

  it('are side by side only where there are two, and in the query only when picked', () => {
    expect(viewOf({ with: 'github,depot', side: 1 })).toEqual({ with: 'depot,github', side: 1 });
    expect(viewOf({ with: 'depot', side: 1 })).toEqual({ with: 'depot' });
    expect(viewOf({ side: 1 })).toEqual({});
    expect(viewOf({ with: ['depot'] })).toEqual({});
    expect(viewOf({ with: ['x,github,depot,y'], side: 1 })).toEqual({});
    expect(viewOf({ need: ['x,macos,y'] })).toEqual({});
  });

  it('have a price at 4 vCPUs a system, an arm-only provider’s under arm64', () => {
    const flamewill = runnerById('flamewill');
    const github = runnerById('github');

    expect(flamewill?.at4).toMatchObject({ linux: null, linuxArm: flamewill?.usdAt4 });
    expect(github?.at4.linux).toBe(github?.usdAt4);
    expect(github?.at4.windows).toBeGreaterThan(github?.at4.linux ?? Infinity);
  });
});

describe('the repos on each provider', () => {
  it('go by the label a row ran on, so a report from before the catalogue knew a provider counts', () => {
    const uses = usesBy([
      use('pip/app', {
        name: 'self-hosted',
        label: 'checklane-kvm',
        minutesShare: 0.9,
        queueP50Sec: 3,
      }),
      use('pip/app', {
        name: 'GitHub-hosted',
        label: 'ubuntu-latest',
        minutesShare: 0.1,
        queueP90Sec: 20,
      }),
      use('mo/app', { name: 'self-hosted', label: 'my-own-box', minutesShare: 1 }),
    ]);

    expect(uses['Checklane']).toEqual([
      {
        repo: 'pip/app',
        score: 80,
        label: 'checklane-kvm',
        minutesShare: 0.9,
        queueP50Sec: 3,
        queueP90Sec: null,
      },
    ]);
    expect(uses[GITHUB]?.[0]).toMatchObject({ label: 'ubuntu-latest', queueP90Sec: 20 });
    expect(Object.keys(uses).toSorted()).toEqual(['Checklane', GITHUB]);
  });

  it('count a repo once a provider, its sizes’ shares together and the label of the one with the most', () => {
    const uses = usesBy([
      use('pip/app', {
        name: 'GitHub-hosted',
        label: 'ubuntu-latest',
        minutesShare: 0.2,
        queueP50Sec: 9,
      }),
      use('pip/app', {
        name: 'GitHub-hosted larger',
        label: 'ubuntu-latest-8-cores',
        minutesShare: 0.7,
        queueP50Sec: 4,
      }),
    ]);

    expect(uses[GITHUB]).toHaveLength(1);
    expect(uses[GITHUB]?.[0]?.minutesShare).toBeCloseTo(0.9);
    expect(uses[GITHUB]?.[0]).toMatchObject({ label: 'ubuntu-latest-8-cores', queueP50Sec: 4 });
  });

  it('leave out a self-hosted label that only holds a provider’s word', () => {
    const uses = usesBy([
      use('mo/app', { name: 'self-hosted', label: 'blacksmith', minutesShare: 1 }),
      use('pip/app', { name: 'self-hosted', label: 'my-depot-box', minutesShare: 1 }),
    ]);

    expect(uses).toEqual({});
  });

  it('take a stack’s provider by its name, for a report with no runners of its own', () => {
    const uses = usesBy([
      use('mo/app', { name: 'Blacksmith' }),
      use('pip/app', { name: 'Mystery' }),
    ]);

    expect(uses['Blacksmith']).toEqual([
      {
        repo: 'mo/app',
        score: 80,
        label: null,
        minutesShare: null,
        queueP50Sec: null,
        queueP90Sec: null,
      },
    ]);
    expect(Object.keys(uses)).toEqual(['Blacksmith']);
  });

  it('run from the largest share down, then the higher score, then by name', () => {
    const on = (repo: string, minutesShare: number, score: number) =>
      use(repo, { name: 'Depot', label: 'depot-ubuntu-24.04-4', minutesShare, score });
    const uses = usesBy([on('a/low', 0.5, 60), on('b/top', 1, 70), on('c/high', 0.5, 90)]);

    expect(uses['Depot']?.map(({ repo }) => repo)).toEqual(['b/top', 'c/high', 'a/low']);
  });

  it('are counted for the table, and cut to the first of them for a provider’s page', () => {
    const uses = usesBy(
      Array.from({ length: REPOS_SHOWN + 2 }, (_, at) =>
        use(`pip/app-${at}`, { name: 'Depot', label: 'depot-ubuntu-24.04-4', minutesShare: 1 }),
      ),
    );

    expect(countsOf(uses)).toEqual({ counts: { Depot: REPOS_SHOWN + 2 } });
    expect(reposOn(uses, 'Depot')).toMatchObject({ count: REPOS_SHOWN + 2 });
    expect(reposOn(uses, 'Depot').repos).toHaveLength(REPOS_SHOWN);
    expect(reposOn(uses, 'Checklane')).toEqual({ count: 0, repos: [] });
  });
});

describe('the paths', () => {
  it('are /runners and /runners/<id>, and nothing under or beside them', () => {
    expect(isRunnersPath('/runners')).toBe(true);
    expect(isRunnersPath('/runners/')).toBe(false);
    expect(runnerPathId('/runners/checklane')).toBe('checklane');
    expect(runnerPathId('/runners/checklane/history')).toBeUndefined();
    expect(runnerPathId('/runners/Checklane')).toBeUndefined();
    expect(runnerPathId('/pip/app')).toBeUndefined();
  });
});

describe('a price a minute in words', () => {
  it.each([
    [0.004, '$0.004'],
    [0.00054, '$0.00054'],
    [0.08, '$0.080'],
    [0.012, '$0.012'],
    [0.0022, '$0.0022'],
    [1.5, '$1.500'],
  ])('writes %s as %s', (usd, words) => {
    expect(perMinuteWords(usd)).toBe(words);
  });
});

describe('the best of a row', () => {
  it('names the best of a row’s numbers, by which way is better', () => {
    expect(bestOf([3, 1, 2], 'lower')).toBe(1);
    expect(bestOf([3, 1, 2], 'higher')).toBe(0);
    expect(bestOf([null, 4, 2], 'higher')).toBe(1);
  });

  it('names none where there’s nothing to be the best of, or two tie', () => {
    expect(bestOf([null, 4], 'lower')).toBeUndefined();
    expect(bestOf([], 'lower')).toBeUndefined();
    expect(bestOf([2, 2, 5], 'lower')).toBeUndefined();
  });
});
