import { describe, expect, it } from 'vite-plus/test';

import { meeting, runners } from '../runners';
import { measured } from './bench';
import {
  ascending,
  benchColumns,
  benchInOrder,
  benchOrderOf,
  benchRowsOf,
  benchSystemOf,
  benchViewOf,
  bestByColumn,
  orderAfter,
  valueIn,
} from './bench-table';

const columnOf = (key: string) => {
  const column = benchColumns.find((each) => each.key === key);
  if (column === undefined) throw new Error(`no column ${key}`);

  return column;
};

describe('the rows', () => {
  it('has a row for each runner measured on the system, and lists every other provider after', () => {
    for (const system of ['linux', 'linuxArm', 'macos'] as const) {
      const { rows, unmeasured } = benchRowsOf(system, runners);

      expect(rows).toHaveLength(measured.filter((each) => each.system === system).length);
      expect(rows.length + unmeasured.length).toBeGreaterThanOrEqual(runners.length);
      expect(new Set([...rows, ...unmeasured].map(({ runner }) => runner.id)).size).toBe(
        runners.length,
      );
    }
  });

  it('says where a provider not measured on the system was measured instead', () => {
    const { unmeasured } = benchRowsOf('linux', runners);
    const flamewill = unmeasured.find(({ runner }) => runner.id === 'flamewill');
    expect(flamewill?.elsewhere).toEqual(['linuxArm']);

    for (const runner of runners) {
      if (measured.some(({ provider }) => provider === runner.id)) continue;

      expect(unmeasured.find((row) => row.runner === runner)?.elsewhere).toEqual([]);
    }
  });

  it('gives a provider the copy never measured no row, and nowhere else to look', () => {
    const [real] = runners;
    if (real === undefined) throw new Error('the catalogue is empty');
    const never = { ...real, id: 'a-provider-never-measured', name: 'Never measured' };
    const { rows, unmeasured } = benchRowsOf('linux', [...runners, never]);

    expect(rows.some(({ runner }) => runner === never)).toBe(false);
    expect(unmeasured.find(({ runner }) => runner === never)?.elsewhere).toEqual([]);
  });

  it('keeps to the providers the filters leave', () => {
    const shown = meeting(['mcp']);
    const { rows, unmeasured } = benchRowsOf('linux', shown);

    expect([...rows, ...unmeasured].every(({ runner }) => shown.includes(runner))).toBe(true);
  });

  it('prices a row as the runner measured, not the 4-vCPU price', () => {
    const { rows } = benchRowsOf('macos', runners);
    const github = rows.find(({ runner }) => runner.id === 'github');

    expect(github?.price).toBe(0.062);
    expect(rows.find(({ runner }) => runner.id === 'bitrise')?.price).toBeNull();
  });
});

describe('the order', () => {
  const { rows } = benchRowsOf('linux', runners);

  it('puts the fastest Redis build first by default, GitHub among the rest', () => {
    const ordered = benchInOrder(rows, benchOrderOf(undefined));
    const redis = columnOf('redis');
    const seconds = ordered.map((row) => valueIn(row, redis) ?? Infinity);

    expect(seconds).toEqual(seconds.toSorted((a, b) => a - b));
    expect(ordered[0]?.runner.id).not.toBe('github');
  });

  it('puts the best first for a higher-is-better column, and the reverse after a second press', () => {
    const cpu = columnOf('cpu');
    const best = benchInOrder(rows, 'cpu').map((row) => valueIn(row, cpu) ?? -1);
    const [worst] = benchInOrder(rows, orderAfter('cpu', 'cpu'));

    expect(best).toEqual(best.toSorted((a, b) => b - a));
    expect(worst === undefined ? null : valueIn(worst, cpu)).toBe(
      Math.min(...best.filter((value) => value >= 0)),
    );
  });

  it('keeps a row with no number last, either way round', () => {
    const price = columnOf('price');
    const last = (order: string) => {
      const row = benchInOrder(rows, order).at(-1);

      return row === undefined ? undefined : valueIn(row, price);
    };

    expect(last('price')).toBeNull();
    expect(last('-price')).toBeNull();
  });

  it('says which way an order runs', () => {
    expect(ascending('redis')).toBe(true);
    expect(ascending('-redis')).toBe(false);
    expect(ascending('cpu')).toBe(false);
    expect(ascending('name')).toBe(true);
  });
});

describe('the best of each column', () => {
  it('marks the lowest where lower is better and the highest where higher is', () => {
    const { rows } = benchRowsOf('linux', runners);
    const best = bestByColumn(rows);
    const redis = columnOf('redis');
    const download = columnOf('download');
    const atRedis = rows[best.get('redis') ?? -1];
    const atDownload = rows[best.get('download') ?? -1];
    const seconds = rows.flatMap((row) => valueIn(row, redis) ?? []);
    const speeds = rows.flatMap((row) => valueIn(row, download) ?? []);

    expect(atRedis === undefined ? null : valueIn(atRedis, redis)).toBe(Math.min(...seconds));
    expect(atDownload === undefined ? null : valueIn(atDownload, download)).toBe(
      Math.max(...speeds),
    );
  });

  it('marks none where two tie', () => {
    const { rows } = benchRowsOf('linux', runners);
    const checklane = rows.find(({ runner }) => runner.id === 'checklane');
    if (checklane === undefined) throw new Error('no Checklane row');

    expect(bestByColumn([checklane, { ...checklane }]).has('redis')).toBe(false);
  });
});

describe('the query', () => {
  it('leaves out the usual tab, system and order', () => {
    expect(benchViewOf({})).toEqual({ tab: undefined, system: undefined, order: undefined });
    expect(benchViewOf({ tab: 'prices', system: 'x64', order: 'redis' })).toEqual({
      tab: undefined,
      system: undefined,
      order: undefined,
    });
  });

  it('keeps a known tab, system and order, and drops anything else', () => {
    expect(benchViewOf({ tab: 'bench', system: 'arm64', order: '-cpu' })).toEqual({
      tab: 'bench',
      system: 'arm64',
      order: '-cpu',
    });
    expect(benchViewOf({ tab: ['bench'], system: 3, order: 'speed' })).toEqual({
      tab: undefined,
      system: undefined,
      order: undefined,
    });
    expect(benchSystemOf('macos')).toBe('macos');
  });
});
