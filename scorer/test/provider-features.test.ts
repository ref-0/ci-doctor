import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FEATURES, FEATURES_READ, FEATURE_MEANINGS } from '../src/provider-features.ts';
import type { Fact, FeatureKey, Features, Stated } from '../src/provider-features.ts';
import { PROVIDERS } from '../src/providers.ts';

const keys = FEATURE_MEANINGS.map(({ key }) => key);
const stated = ['freeTier', 'concurrency', 'regions', 'isolation', 'soc2'] as const;

/** Every answer and statement an entry holds, each with its name. */
const sourced = (features: Features): Array<readonly [string, Fact<unknown> | Stated]> => [
  ...keys.flatMap((key) => (features[key] === undefined ? [] : [[key, features[key]] as const])),
  ...stated.flatMap((key) => (features[key] === undefined ? [] : [[key, features[key]] as const])),
];

describe('FEATURES', () => {
  it('holds GitHub and every provider in the catalogue, and nobody else', () => {
    assert.deepEqual(Object.keys(FEATURES).sort(), ['GitHub', ...PROVIDERS.map(({ name }) => name)].sort());
  });

  it('gives each answer and statement the https page that says it', () => {
    for (const [name, features] of Object.entries(FEATURES))
      for (const [key, { source }] of sourced(features))
        assert.match(source, /^https:\/\/[^\s]+$/, `${name} ${key}`);
  });

  it('links a provider docs, llms.txt and anything an agent connects to over https', () => {
    for (const [name, features] of Object.entries(FEATURES)) {
      const links = [
        features.docs,
        features.llmsTxt,
        features.mcp?.url,
        features.cli?.url,
        features.api?.url,
      ];
      for (const link of links) if (link !== undefined) assert.match(link, /^https:\/\//, `${name} ${link}`);
    }
  });

  it('says how in a sentence, never an empty one', () => {
    for (const [name, features] of Object.entries(FEATURES))
      for (const [key, fact] of sourced(features)) {
        if ('how' in fact && fact.how !== undefined) assert.ok(fact.how.trim().length > 10, `${name} ${key}`);
        if ('text' in fact) assert.ok(fact.text.trim().length > 3, `${name} ${key}`);
      }
  });

  it("marks as coming only what isn't there yet", () => {
    for (const [name, features] of Object.entries(FEATURES))
      for (const key of keys) {
        const fact: Fact<unknown> | undefined = features[key];
        if (fact?.soon === true) assert.equal(fact.value, false, `${name} ${key}`);
      }
  });

  it('names a system for every provider with a price for one', () => {
    for (const provider of PROVIDERS) {
      const systems = FEATURES[provider.name]?.systems ?? {};
      if (provider.rates?.macos !== undefined) assert.notEqual(systems.macos, false, provider.name);
      if (provider.rates?.windows !== undefined) assert.notEqual(systems.windows, false, provider.name);
      if (provider.rates?.linuxArm !== undefined) assert.notEqual(systems.linuxArm64, false, provider.name);
    }
  });
});

describe('FEATURE_MEANINGS', () => {
  it('says what each answer claims, once', () => {
    const every: ReadonlyArray<FeatureKey> = [
      'dockerLayerCache',
      'persistentDisks',
      'cacheBackend',
      'staticIps',
      'sshDebug',
      'jobMetrics',
      'spendLimit',
      'ownCloud',
      'mcp',
      'cli',
      'api',
    ];

    assert.deepEqual(keys, every);
    assert.ok(FEATURE_MEANINGS.every(({ name, means }) => name.length > 2 && means.endsWith('.')));
  });

  it('dates the reading', () => {
    assert.match(FEATURES_READ, /^\d{4}-\d\d-\d\d$/);
  });
});
