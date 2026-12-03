import { describe, expect, it } from 'vite-plus/test';

import {
  besideOf,
  billedMinutes,
  choicesOn,
  comparedOf,
  monthOf,
  pricedOf,
  pricedSystems,
  providerSearchOf,
  vsOf,
} from './price-view';
import { runnerById, type Runner } from './runners';

const named = (id: string): Runner => {
  const runner = runnerById(id);
  if (runner === undefined) throw new Error(`no provider ${id}`);

  return runner;
};

describe('a provider page’s query', () => {
  it('keeps what it can read and leaves the usual job out', () => {
    expect(
      providerSearchOf({
        system: 'macos',
        size: '6-vcpus',
        vcpus: '8',
        minutes: '12.5',
        runs: 300,
      }),
    ).toEqual({
      system: 'macos',
      size: '6-vcpus',
      vcpus: 8,
      minutes: 12.5,
      runs: 300,
      measured: undefined,
    });
    expect(providerSearchOf({ minutes: '2.5', runs: '1000' })).toMatchObject({
      minutes: undefined,
      runs: undefined,
    });
  });

  it('drops a system it doesn’t know, a number out of range and a list', () => {
    expect(
      providerSearchOf({ system: 'beos', vcpus: '0', minutes: '-3', runs: '1.5', size: ['x'] }),
    ).toEqual({
      system: undefined,
      size: undefined,
      vcpus: undefined,
      minutes: undefined,
      runs: undefined,
      measured: undefined,
    });
  });
});

describe('the price worked out', () => {
  it('starts at 4 vCPUs of x64 Linux', () => {
    expect(pricedOf(named('checklane'), {})).toMatchObject({
      system: 'linux',
      vcpus: 4,
      usd: 0.004,
    });
  });

  it('counts a price a vCPU at the vCPUs asked for', () => {
    const blacksmith = named('blacksmith');

    expect(pricedOf(blacksmith, { vcpus: 16 })).toMatchObject({ vcpus: 16, usd: 0.032 });
    expect(pricedOf(blacksmith, { system: 'macos', size: '12-vcpus' })).toMatchObject({
      vcpus: 12,
      usd: 0.16,
    });
  });

  it('is on a system the provider prices, and none with no list price', () => {
    expect(pricedSystems(named('flamewill'))).toEqual(['linuxArm']);
    expect(pricedOf(named('flamewill'), { system: 'windows' })?.system).toBe('linuxArm');
    expect(pricedOf(named('bitrise'), {})).toBeUndefined();
  });

  it('lists a size once, by its label where it has one', () => {
    const keys = choicesOn(named('depot'), 'macos').map(({ key }) => key);

    expect(keys).toEqual(['depot-macos-15', 'depot-macos-latest', 'depot-macos-26']);
  });
});

describe('another provider’s size beside it', () => {
  it('is its size of the same system, else the nearest', () => {
    const github = named('github');

    expect(besideOf(github, 'linux', 4)).toMatchObject({ vcpus: 4, same: true });
    expect(besideOf(github, 'macos', 6)).toMatchObject({ vcpus: 5, same: false });
    expect(besideOf(github, 'macos', undefined)).toBeUndefined();
  });
});

describe('the providers a page compares with', () => {
  const checklane = named('checklane');

  it('are GitHub when the query names none, and no one on GitHub’s own page', () => {
    expect(comparedOf(checklane, undefined).map(({ id }) => id)).toEqual(['github']);
    expect(comparedOf(named('github'), undefined)).toEqual([]);
    expect(comparedOf(checklane, 'none')).toEqual([]);
  });

  it('are the query’s, in its order, never the page’s own, and at most three', () => {
    expect(comparedOf(checklane, 'depot,checklane,github').map(({ id }) => id)).toEqual([
      'depot',
      'github',
    ]);
    expect(providerSearchOf({ vs: 'depot,nobody,depot,github,blacksmith,namespace' }).vs).toBe(
      'depot,github,blacksmith',
    );
    expect(providerSearchOf({ vs: 'none' }).vs).toBe('none');
    expect(providerSearchOf({ vs: ['depot'] }).vs).toBeUndefined();
  });

  it('leave the query when they’re the usual ones', () => {
    expect(vsOf(checklane, ['github'])).toBeUndefined();
    expect(vsOf(checklane, [])).toBe('none');
    expect(vsOf(named('github'), [])).toBeUndefined();
    expect(vsOf(checklane, ['depot', 'github'])).toBe('depot,github');
  });
});

describe('a month of jobs', () => {
  it('bills a short job as it ran by the second, and a whole minute on GitHub', () => {
    const checklane = named('checklane');

    expect(billedMinutes(checklane, 2.5)).toBe(2.5);
    expect(monthOf(checklane, 0.004, 2.5, 1000)).toBeCloseTo(10);
    expect(monthOf(named('github'), 0.012, 2.5, 1000)).toBeCloseTo(36);
  });

  it('rounds up to the minute where the provider bills so, past its grace', () => {
    expect(billedMinutes(named('blacksmith'), 2.5)).toBe(3);
    expect(billedMinutes(named('namespace'), 2.2)).toBe(2);
  });
});
