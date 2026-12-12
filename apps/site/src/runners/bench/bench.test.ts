import { describe, expect, it } from 'vite-plus/test';

import { runners } from '../runners';
import {
  againstGithub,
  BENCH,
  benchSystems,
  buildUsd,
  measuredBeside,
  measured,
  measuredOf,
  medianOf,
  medianWords,
  metrics,
  shownMetrics,
  timesWords,
} from './bench';

const ids = new Set(runners.map(({ id }) => id));

const keys = metrics.map(({ key }) => key).toSorted();

const metricOf = (key: string) => metrics.find((metric) => metric.key === key);

// The copy is of someone else's file: every field is the shape the pages draw, and nothing more.
describe('the copy of runnersbench’s medians', () => {
  it('names only providers the catalogue holds, and systems it measures', () => {
    expect(measured.length).toBeGreaterThan(20);
    expect(measured.filter(({ provider }) => !ids.has(provider))).toEqual([]);
    expect(measured.filter(({ system }) => !benchSystems.some((each) => each === system))).toEqual(
      [],
    );
  });

  it('holds plain labels, a run on runnersbench’s repo and a day', () => {
    const wrong = measured.filter(
      ({ label, run, measuredOn, cpu, location }) =>
        !/^[\w.@:-]{1,80}$/.test(label) ||
        !/^https:\/\/github\.com\/lockyer-labs\/runnersbench\/actions\/runs\/\d+$/.test(run) ||
        !/^\d{4}-\d\d-\d\d$/.test(measuredOn) ||
        [cpu, location].some(
          (text) => text !== null && !/^[\p{L}\p{N}_ .,()@/+-]{1,80}$/u.test(text),
        ),
    );

    expect(wrong).toEqual([]);
    expect(BENCH.generatedOn).toMatch(/^\d{4}-\d\d-\d\d$/);
  });

  it('holds every metric for each runner, a number that isn’t negative or none', () => {
    const wrong = measured.filter(
      ({ medians, samples, vcpus }) =>
        Object.keys(medians).toSorted().join() !== keys.join() ||
        Object.values(medians).some(
          (value) => value !== null && !(Number.isFinite(value) && value >= 0),
        ) ||
        !(samples > 0 && vcpus > 0),
    );

    expect(wrong).toEqual([]);
  });

  it('names a runner once', () => {
    expect(new Set(measured.map(({ label }) => label)).size).toBe(measured.length);
  });
});

describe('a measured runner', () => {
  const blacksmith = measuredOf('blacksmith');

  it('is listed with its provider’s, x64 Linux first', () => {
    expect(blacksmith.map(({ system }) => system)).toEqual(['linux', 'linuxArm', 'macos']);

    // Each provider by what the copy holds of it, so one measured since, or no longer, still holds.
    for (const { id } of runners) {
      const own = measured.filter(({ provider }) => provider === id);

      expect(measuredOf(id)).toHaveLength(own.length);
      expect(measuredOf(id).every(({ provider }) => provider === id)).toBe(true);
    }

    expect(measuredOf('a-provider-never-measured')).toEqual([]);
  });

  it('is set against GitHub’s nearest runner of the same system, more than 1 being better either way', () => {
    const [runner] = blacksmith;
    const github = runner === undefined ? undefined : measuredBeside('github', runner);
    const [queue, cpu] = [metricOf('queueSec'), metricOf('cpuSingle')];
    if (runner === undefined || github === undefined || queue === undefined || cpu === undefined)
      throw new Error('the copy has no x64 Linux runner of Blacksmith’s or GitHub’s');

    expect(againstGithub(runner, cpu)).toBeCloseTo(
      (medianOf(runner, 'cpuSingle') ?? 0) / (medianOf(github, 'cpuSingle') ?? 1),
    );
    expect(againstGithub(runner, queue)).toBeCloseTo(
      (medianOf(github, 'queueSec') ?? 0) / (medianOf(runner, 'queueSec') ?? 1),
    );
    expect(againstGithub(github, cpu)).toBeNull();
  });

  it('has no figure where it or GitHub has no median', () => {
    const mac = blacksmith.find(({ system }) => system === 'macos');
    const cpu = metricOf('cpuSingle');
    if (mac === undefined || cpu === undefined) throw new Error('the copy has no macOS runner');

    expect(medianOf(mac, 'cpuSingle')).toBeNull();
    expect(againstGithub(mac, cpu)).toBeNull();
  });

  it('prices the Redis build as its provider bills it: a whole minute at Blacksmith', () => {
    const [runner] = blacksmith;
    if (runner === undefined) throw new Error('the copy has no runner of Blacksmith’s');

    expect(medianOf(runner, 'redisBuildSec')).toBeLessThan(60);
    expect(buildUsd(runner)).toBe(0.008);
  });

  it('bills a build a hair past a minute as two, where the provider bills by the minute', () => {
    const [runner] = blacksmith;
    if (runner === undefined) throw new Error('the copy has no runner of Blacksmith’s');

    const past = { ...runner, medians: { ...runner.medians, redisBuildSec: 60.001 } };

    expect(buildUsd(past)).toBe(0.016);
  });

  it('keeps a median’s precision, so a page’s rounding can’t move a bill', () => {
    const fine = measured.filter(({ medians }) =>
      Object.values(medians).some((value) => value !== null && String(value).length > 6),
    );

    expect(fine.length).toBeGreaterThan(measured.length / 2);
  });

  it('prices it by the second where the provider does', () => {
    const [runner] = measuredOf('checklane');
    if (runner === undefined) throw new Error('the copy has no runner of Checklane’s');

    const seconds = medianOf(runner, 'redisBuildSec') ?? 0;

    expect(buildUsd(runner)).toBeCloseTo((seconds / 60) * 0.004, 5);
  });
});

describe('the words', () => {
  it('show a median to three figures, a large one whole', () => {
    expect(medianWords(2.412)).toBe('2.41');
    expect(medianWords(19.3)).toBe('19.3');
    expect(medianWords(334.06)).toBe('334');
    expect(medianWords(13671.5)).toBe('13,672');
  });

  it('show a ratio to a decimal', () => {
    expect(timesWords(1.62)).toBe('1.6×');
    expect(timesWords(12.4)).toBe('12×');
  });

  it('show seven of the metrics on a page', () => {
    expect(shownMetrics).toHaveLength(7);
  });
});
