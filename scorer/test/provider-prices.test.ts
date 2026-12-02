import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COMPARED_VCPUS,
  GITHUB,
  githubLines,
  githubUsdAt4,
  priceLines,
  usdAt4,
} from '../src/provider-prices.ts';
import { PROVIDERS } from '../src/providers.ts';
import type { Provider } from '../src/providers.ts';
import { priceOf } from '../src/runners.ts';

const named = (name: string): Provider => {
  const provider = PROVIDERS.find((each) => each.name === name);
  assert.ok(provider, `no provider ${name}`);
  return provider;
};

const base = { ...named('Blacksmith'), rates: undefined, sizes: undefined, units: undefined };

describe('usdAt4', () => {
  it('is 4 of a rate for a vCPU, free of float dust', () => {
    assert.equal(usdAt4({ ...base, rates: { linux: 0.0006 } }, 'linux'), 0.0024);
    assert.equal(usdAt4({ ...base, rates: { linux: 0.001 } }, 'linux'), 0.004);
  });

  it("is a flat rate whatever the size, and a table's price for 4", () => {
    assert.equal(usdAt4({ ...base, rates: { linux: { flat: 0.01 } } }, 'linux'), 0.01);
    assert.equal(usdAt4({ ...base, rates: { linux: { byVcpus: { 2: 0.004, 4: 0.008 } } } }, 'linux'), 0.008);
    assert.equal(usdAt4({ ...base, rates: { linux: { byVcpus: { 2: 0.004 } } } }, 'linux'), null);
  });

  it('is the cheapest named size of 4 for the system, where the system has no rate', () => {
    const provider = {
      ...base,
      sizes: {
        'a-4': [4, 0.009],
        'a-4-fast': [4, 0.007],
        'a-8': [8, 0.001],
        'a-4-arm': [4, 0.003],
        'a-4-unpriced': [4, null],
      },
    } satisfies Provider;

    assert.equal(usdAt4(provider, 'linux'), 0.007);
    assert.equal(usdAt4(provider, 'linuxArm'), 0.003);
  });

  it('takes a rate before a named size, which is a runner for one purpose', () => {
    const provider = {
      ...base,
      rates: { linux: 0.002 },
      sizes: { 'a-review': [4, 0.004] },
    } satisfies Provider;

    assert.equal(usdAt4(provider, 'linux'), 0.008);
    assert.equal(usdAt4(named('StarSling'), 'linux'), 0.008);
    assert.equal(usdAt4({ ...provider, rates: { linux: { byVcpus: { 2: 0.003 } } } }, 'linux'), 0.004);
  });

  it('is null for a system the provider prices none of', () => {
    assert.equal(usdAt4({ ...base, rates: { linux: 0.001 } }, 'macos'), null);
    assert.equal(usdAt4(base, 'linux'), null);
  });

  it("is 4 of Namespace's units for Linux, more for Windows, its shape of 4 on macOS, and none for arm64", () => {
    const namespace = named('Namespace');
    assert.ok(namespace.units);

    assert.equal(usdAt4(namespace, 'linux'), Math.round(4 * namespace.units.usd * 1e6) / 1e6);
    assert.equal(
      usdAt4(namespace, 'windows'),
      Math.round(4 * namespace.units.usd * namespace.units.windows * 1e6) / 1e6,
    );
    assert.equal(usdAt4(namespace, 'macos'), 0.04);
    assert.equal(usdAt4({ ...namespace, units: { ...namespace.units, macos: { '6x14': 60 } } }, 'macos'), null);
    assert.equal(usdAt4(namespace, 'linuxArm'), null);
  });

  it("agrees with what a report's job is priced at, for every provider with a named size of 4", () => {
    for (const provider of PROVIDERS)
      for (const [label, [vcpus, usd]] of Object.entries(provider.sizes ?? {})) {
        if (vcpus !== COMPARED_VCPUS || usd === null) continue;

        const priced = priceOf([label]);
        if (priced === null) continue;

        assert.equal(priced.usdPerMinute, usd, label);
      }
  });
});

describe('priceLines', () => {
  it('is a line a size, the systems in order and the smallest first', () => {
    const lines = priceLines({
      ...base,
      rates: { macos: { flat: 0.08 }, linux: { byVcpus: { 8: 0.016, 2: 0.004 } }, linuxArm: 0.0005 },
    });

    assert.deepEqual(
      lines.map(({ system, size, vcpus, usd }) => [system, size, vcpus, usd]),
      [
        ['linux', '2 vCPUs', 2, 0.004],
        ['linux', '8 vCPUs', 8, 0.016],
        ['linuxArm', 'a vCPU', 1, 0.0005],
        ['macos', 'any size', undefined, 0.08],
      ],
    );
  });

  it('gives a named size its label, and the system the label names', () => {
    const lines = priceLines({
      ...base,
      sizes: { 'x-windows-4': [4, 0.02], 'x-ubuntu-4-arm': [4, 0.005], 'x-macos': [6, null] },
    });

    assert.deepEqual(
      lines.map(({ system, label, usd }) => [system, label, usd]),
      [
        ['linuxArm', 'x-ubuntu-4-arm', 0.005],
        ['windows', 'x-windows-4', 0.02],
        ['macos', 'x-macos', null],
      ],
    );
  });

  it('holds a line for every price in the catalogue, and none for a provider with no list price', () => {
    for (const provider of PROVIDERS) {
      const priced =
        provider.rates !== undefined || provider.sizes !== undefined || provider.units !== undefined;
      assert.equal(priceLines(provider).length > 0, priced, provider.name);
    }
  });
});

describe("GitHub's own runners", () => {
  it('are priced from the labels GitHub documents, every line with a price', () => {
    const lines = githubLines();

    assert.ok(lines.length >= 15);
    assert.ok(lines.every((line) => line.usd !== null && line.label !== undefined));
    assert.equal(lines.find((line) => line.label === 'ubuntu-latest-4-cores')?.usd, githubUsdAt4());
    assert.equal(
      lines.find((line) => line.label === 'ubuntu-latest')?.usd,
      priceOf(['ubuntu-latest'])?.usdPerMinute,
    );
  });

  it('say where the prices are', () => {
    assert.match(GITHUB.page, /^https:\/\/docs\.github\.com\//);
    assert.match(GITHUB.read, /^\d{4}-\d\d-\d\d$/);
  });
});
