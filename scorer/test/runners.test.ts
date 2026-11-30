import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { costOf, priceOf, PRICES, runnerOf, vcpusOf } from '../src/runners.ts';

describe('vcpusOf', () => {
  it('reads a size a label names', () => {
    assert.equal(vcpusOf(['electron-arc-centralus-linux-amd64-32core'], false), 32);
    assert.equal(vcpusOf(['ubuntu-latest-4-cores'], false), 4);
    assert.equal(vcpusOf(['blacksmith-4vcpu-ubuntu-2404'], false), 4);
    assert.equal(vcpusOf(['nscloud-ubuntu-22.04-amd64-8x16'], false), 8);
    assert.equal(vcpusOf(['depot-ubuntu-24.04-16'], false), 16);
    assert.equal(vcpusOf(['warp-ubuntu-latest-x64-8x'], false), 8);
    assert.equal(vcpusOf(['ubicloud-standard-30-arm'], false), 30);
  });

  it("takes GitHub's standard sizes, Linux and Windows halved on a private repo", () => {
    assert.equal(vcpusOf(['ubuntu-latest'], false), 4);
    assert.equal(vcpusOf(['ubuntu-24.04-arm'], true), 2);
    assert.equal(vcpusOf(['windows-2022'], false), 4);
    assert.equal(vcpusOf(['ubuntu-slim'], false), 1);
    assert.equal(vcpusOf(['macos-15-intel'], false), 4);
    assert.equal(vcpusOf(['macos-latest'], true), 3);
  });

  it("takes GitHub's larger macOS runners by the sizes it documents", () => {
    assert.equal(vcpusOf(['macos-latest-large'], false), 12);
    assert.equal(vcpusOf(['macos-15-large'], true), 12);
    assert.equal(vcpusOf(['macos-latest-xlarge'], false), 5);
  });

  it('knows no size for a self-hosted runner, or a larger runner named without one', () => {
    assert.equal(vcpusOf(['self-hosted', 'linux', 'x64'], false), null);
    assert.equal(vcpusOf(['ubuntu-latest-large'], false), null);
    assert.equal(vcpusOf(['windows-2022-xl'], true), null);
    assert.equal(vcpusOf([], false), null);
  });
});

describe('runnerOf', () => {
  it('names a runner by its first label past self-hosted', () => {
    assert.equal(runnerOf(['self-hosted', 'gpu-box']), 'gpu-box');
    assert.equal(runnerOf([]), null);
  });
});

describe('priceOf', () => {
  const usd = (...labels: string[]) => priceOf(labels)?.usdPerMinute;
  const near = (actual: number | undefined, expected: number) =>
    assert.ok(
      actual !== undefined && Math.abs(actual - expected) < 1e-9,
      `${actual} isn't ${expected}`,
    );

  it("prices GitHub's runners by its table, billed in whole minutes", () => {
    assert.deepEqual(priceOf(['ubuntu-latest']), { usdPerMinute: 0.006, wholeMinutes: true });
    near(usd('ubuntu-24.04-arm'), 0.005);
    near(usd('windows-2022'), 0.01);
    near(usd('ubuntu-slim'), 0.002);
    near(usd('macos-15'), 0.062);
    near(usd('macos-15-large'), 0.077);
    near(usd('macos-15-xlarge'), 0.102);
    near(usd('ubuntu-24.04-64core'), 0.162);
    near(usd('ubuntu-24.04-arm64-16core'), 0.026);
    near(usd('windows-2022-8-cores'), 0.042);
  });

  it("prices another provider's runner by its size", () => {
    assert.deepEqual(priceOf(['blacksmith-4vcpu-ubuntu-2404']), {
      usdPerMinute: 0.008,
      wholeMinutes: true,
    });
    assert.equal(priceOf(['depot-ubuntu-24.04-4'])?.wholeMinutes, false);
    near(usd('blacksmith-8vcpu-ubuntu-2404-arm'), 0.01);
    near(usd('blacksmith-2vcpu-windows-2025'), 0.008);
    near(usd('blacksmith-6vcpu-macos-15'), 0.08);
    near(usd('depot-ubuntu-24.04'), 0.006);
    near(usd('depot-ubuntu-24.04-arm-16'), 0.048);
    near(usd('depot-windows-2025-4'), 0.016);
    near(usd('depot-macos-15'), 0.08);
    near(usd('nscloud-ubuntu-22.04-amd64-8x16'), 0.008);
    near(usd('nscloud-ubuntu-22.04-amd64-4x16'), 0.008);
    near(usd('nscloud-macos-sequoia-arm64-6x14'), 0.07);
    near(usd('warp-ubuntu-latest-x64-16x'), 0.032);
    near(usd('warp-ubuntu-2404-arm64-4x'), 0.006);
    near(usd('warp-ubuntu-2604-arm64-6x-xfast'), 0.08);
    near(usd('warp-windows-2025-x64-8x'), 0.032);
    near(usd('warp-macos-15-arm64-12x'), 0.16);
    near(usd('ubicloud-standard-8'), 0.005);
    near(usd('ubicloud'), 0.00125);
  });

  it("gives no price where the labels don't say whose runner it is or what size", () => {
    assert.equal(priceOf(['self-hosted', 'big-box']), null);
    assert.equal(priceOf(['self-hosted', 'ubuntu-latest']), null);
    assert.equal(priceOf(['ubuntu-latest-large']), null);
    assert.equal(priceOf(['ubuntu-24.04-12core']), null);
    assert.equal(priceOf(['namespace-profile-default']), null);
    assert.equal(priceOf(['runs-on=1/runner=4cpu-linux-x64']), null);
    assert.equal(priceOf(['depot-ubuntu-24.04-gpu']), null);
    assert.equal(priceOf(['warp-macos-15-arm64-9x']), null);
  });

  it('names the day the prices were read and a page for each provider priced', () => {
    assert.match(PRICES.date, /^\d{4}-\d{2}-\d{2}$/);
    for (const [name, url] of PRICES.sources) assert.match(url, /^https:\/\//, name);
  });
});

describe('costOf', () => {
  it('rounds a job up to a whole minute only where the provider bills that way', () => {
    assert.equal(costOf(0.2, { usdPerMinute: 0.006, wholeMinutes: true }), 0.006);
    assert.equal(costOf(2.1, { usdPerMinute: 0.01, wholeMinutes: true }), 0.03);
    assert.equal(costOf(0.5, { usdPerMinute: 0.008, wholeMinutes: false }), 0.004);
  });
});
