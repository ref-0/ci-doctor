import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PROVIDERS } from '../src/providers.ts';
import { costOf, priceOf, PRICES, providerOf, runnerOf, vcpusOf } from '../src/runners.ts';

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

describe("a provider's sizes", () => {
  it("reads each provider's own way of naming a size, and its default", () => {
    assert.equal(vcpusOf(['checklane'], true), 4);
    assert.equal(vcpusOf(['Checklane-8VCPU-Ubuntu-2404'], true), 8);
    assert.equal(vcpusOf(['depot-ubuntu-24.04'], true), 2);
    assert.equal(vcpusOf(['depot-ubuntu-24.04-arm-8'], true), 8);
    assert.equal(vcpusOf(['depot-ubuntu-latest-8'], true), 8);
    assert.equal(vcpusOf(['depot-macos-15'], true), 7);
    assert.equal(vcpusOf(['depot-macos-latest'], true), 9);
    assert.equal(vcpusOf(['luxor-ubuntu-large-8c-16g'], true), 8);
    assert.equal(vcpusOf(['celesto-large'], true), 4);
    assert.equal(vcpusOf(['groundbox-macos'], true), null);
    assert.equal(vcpusOf(['starsling-ubuntu-26.04'], true), 4);
    assert.equal(vcpusOf(['monkci-ubuntu-24.04-16'], true), 16);
    assert.equal(vcpusOf(['runs-on=1', 'runner=8cpu-linux-x64'], true), 8);
    assert.equal(vcpusOf(['bitrise-runner-linux-pool'], true), null);
  });

  it("guesses no size for a provider's label that names none, whatever the other labels say", () => {
    assert.equal(vcpusOf(['blacksmith', 'ubuntu-latest'], false), null);
    assert.equal(priceOf(['blacksmith', 'ubuntu-latest']), null);
    assert.equal(priceOf(['blacksmith']), null);
  });

  it("gives a provider's default size only to its bare label and one that names a system", () => {
    assert.equal(vcpusOf(['depot-ubuntu-latest'], true), 2);
    assert.equal(vcpusOf(['ubicloud-arm'], true), 2);
    assert.equal(priceOf(['ubicloud-arm'])?.usdPerMinute, 0.00125);
    assert.equal(vcpusOf(['depot-windows-2025'], true), 2);
    assert.equal(vcpusOf(['depot-cache'], true), null);
    assert.equal(priceOf(['depot-cache']), null);
    assert.equal(vcpusOf(['depot-macos-14'], true), null);
    assert.equal(priceOf(['depot-macos-14']), null);
    assert.equal(vcpusOf(['checklane-kvm'], true), 4);
    assert.equal(vcpusOf(['checklane-ubuntu-2604-kvm'], true), 4);
    assert.equal(vcpusOf(['checklane-cache'], true), null);
  });

  it("reads no size from a Namespace profile's name, which the customer chose", () => {
    assert.equal(vcpusOf(['namespace-profile-linux-4x8'], true), null);
    assert.equal(priceOf(['namespace-profile-linux-4x8']), null);
    assert.equal(vcpusOf(['namespace-profile-linux-8vcpu'], true), null);
    assert.equal(vcpusOf(['bitrise-runner-linux-16cpu'], true), null);
  });
});

describe('providerOf', () => {
  it("names the provider a label is of, and none for GitHub's own or a stranger's", () => {
    assert.equal(providerOf(['checklane-4vcpu-ubuntu-2404'])?.name, 'Checklane');
    assert.equal(providerOf(['self-hosted', 'homemade-small'])?.name, 'Homemade');
    assert.equal(providerOf(['runs-on,runner=2cpu-linux-x64'])?.name, 'RunsOn');
    assert.equal(providerOf(['runs-on=1/runner=4cpu-linux-x64'])?.name, 'RunsOn');
    assert.equal(providerOf(['namespace-profile-default'])?.name, 'Namespace');
    assert.equal(providerOf(['tenki-ubuntu-medium-4c-8g'])?.name, 'Luxor');
    assert.equal(providerOf(['Checklane-8VCPU-Ubuntu-2404'])?.name, 'Checklane');
    assert.equal(providerOf(['ubuntu-latest']), null);
    assert.equal(providerOf(['boatload']), null);
    assert.equal(providerOf(['heaven-4vcpu-ubuntu-2404'])?.name, 'Heaven');
    assert.equal(providerOf(['heavenly']), null);
    assert.equal(providerOf(['warpspeed']), null);
    assert.equal(providerOf(['self-hosted', 'linux']), null);
    assert.equal(providerOf(['self-hosted', 'depot-cache']), null);
    assert.equal(providerOf(['Self-Hosted', 'checklane']), null);
  });
});

describe('the catalogue', () => {
  it('holds each provider once, with lowercase label starts none of which another holds', () => {
    const names = PROVIDERS.map((p) => p.name);
    assert.equal(new Set(names).size, names.length);
    const starts = PROVIDERS.flatMap((p) => p.labels);
    assert.equal(new Set(starts).size, starts.length);

    for (const start of starts) assert.equal(start, start.toLowerCase());
  });

  it('gives each a site, a page and the day it was read', () => {
    for (const p of PROVIDERS) {
      assert.match(p.site, /^https:\/\//, p.name);
      assert.match(p.page, /^https:\/\//, p.name);
      assert.match(p.read, /^\d{4}-\d{2}-\d{2}$/, p.name);
      assert.ok(p.labels.length > 0, p.name);
    }
  });

  it("prices each named size as the label's own provider, at a price above nothing", () => {
    for (const p of PROVIDERS)
      for (const [label, [vcpus, usd]] of Object.entries(p.sizes ?? {})) {
        assert.equal(providerOf([label])?.name, p.name, label);
        assert.equal(label, label.toLowerCase(), label);
        assert.ok(vcpus > 0, label);
        assert.equal(vcpusOf([label], true), vcpus, label);
        assert.equal(priceOf([label])?.usdPerMinute ?? null, usd, label);

        if (usd !== null) assert.ok(usd > 0 && usd < 1, label);
      }
  });

  it('says why a provider has no price', () => {
    for (const p of PROVIDERS) if (!p.rates && !p.sizes && !p.units) assert.ok(p.note, p.name);
  });

  it('compiles each pattern', () => {
    for (const p of PROVIDERS)
      for (const pattern of [p.size, p.unpriced, p.custom]) if (pattern) new RegExp(pattern);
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
    near(usd('depot-ubuntu-latest-8'), 0.024);
    near(usd('depot-windows-latest-16'), 0.064);
    near(usd('nscloud-ubuntu-22.04-amd64-8x16'), 0.008);
    near(usd('nscloud-ubuntu-22.04-amd64-4x16'), 0.008);
    near(usd('nscloud-ubuntu-22.04-amd64-8x8'), 0.008);
    near(usd('nscloud-windows-2022-amd64-4x8'), 0.008);
    near(usd('nscloud-ubuntu-24.04-amd64-64x128'), 0.08);
    near(usd('nscloud-ubuntu-24.04-amd64-32x128'), 0.064);
    near(usd('nscloud-windows-2022-amd64-32x128'), 0.128);
    near(usd('nscloud-macos-sequoia-arm64-6x14'), 0.06);
    near(usd('nscloud-macos-tahoe-arm64-12x56'), 0.18);
    near(usd('warp-ubuntu-latest-x64-16x'), 0.032);
    near(usd('warp-ubuntu-2404-arm64-4x'), 0.006);
    near(usd('warp-ubuntu-2604-arm64-6x-xfast'), 0.08);
    near(usd('warp-windows-2025-x64-8x'), 0.032);
    near(usd('warp-macos-15-arm64-12x'), 0.16);
    near(usd('ubicloud-standard-8'), 0.008);
    near(usd('ubicloud-standard-4-arm'), 0.0025);
    near(usd('ubicloud'), 0.002);
  });

  it('rounds a job up to a whole minute only at a provider that bills that way', () => {
    const rounds: Record<string, readonly [label: string, whole: boolean]> = {
      Blacksmith: ['blacksmith-4vcpu-ubuntu-2404', true],
      Checklane: ['checklane-4vcpu-ubuntu-2404', false],
      Depot: ['depot-ubuntu-24.04-4', false],
      Namespace: ['nscloud-ubuntu-24.04-amd64-4x8', true],
      WarpBuild: ['warp-ubuntu-2404-x64-4x', true],
      Ubicloud: ['ubicloud-standard-4', true],
      Avrea: ['avrea-ubuntu-24.04-4-vcpu', false],
      Luxor: ['luxor-ubuntu-medium-4c-8g', false],
      Groundbox: ['groundbox-4vcpu', false],
      Celesto: ['celesto-large', false],
      boat: ['boat', false],
      Homemade: ['homemade-small', false],
      Instabox: ['instabox-medium', false],
      'Run Cloud': ['runcloud-standard-4', false],
      Archil: ['archil-ubuntu-24.04-4cpu', false],
      StarSling: ['starsling-ubuntu-26.04', false],
      Runloft: ['runloft-ubuntu-24.04-4cpu', false],
      'Monk CI': ['monkci-ubuntu-24.04-4', false],
      FlameWill: ['flamewill-4vcpu-16gb-ubuntu-2404', true],
      Jog: ['jog-4vcpu', false],
      FasterCI: ['fasterci-large', false],
      Latchkey: ['latchkey-medium', true],
    };

    assert.deepEqual(
      Object.keys(rounds),
      PRICES.sources.slice(1).map(([name]) => name),
    );

    for (const [name, [label, whole]] of Object.entries(rounds)) {
      assert.equal(providerOf([label])?.name, name, label);
      assert.equal(priceOf([label])?.wholeMinutes, whole, label);
    }
  });

  it('bills half a minute as run at a provider that bills by the second, and as a whole one where it rounds', () => {
    near(costOf(0.5, priceOf(['jog'])!), 0.0006);
    near(costOf(0.5, priceOf(['flamewill-2vcpu-8gb-ubuntu-2404'])!), 0.0009);
    near(costOf(0.5, priceOf(['latchkey-small'])!), 0.0025);
  });

  it("prices a provider's runner by its rate, its table of sizes or its named sizes", () => {
    near(usd('checklane-4vcpu-ubuntu-2404'), 0.004);
    near(usd('checklane'), 0.004);
    near(usd('checklane-16vcpu-ubuntu-2604-kvm'), 0.016);
    near(usd('avrea-ubuntu-24.04-arm-4-vcpu'), 0.024);
    near(usd('avrea-macos-26-8-vcpu'), 0.08);
    near(usd('luxor-ubuntu-medium-4c-8g'), 0.008);
    near(usd('luxor-macos-26-small'), 0.08);
    near(usd('groundbox-4vcpu'), 0.007);
    near(usd('groundbox-8vcpu-ubuntu-2404'), 0.013);
    near(usd('groundbox-16vcpu-arm'), 0.024);
    near(usd('groundbox-windows-2vcpu'), 0.007);
    near(usd('groundbox-macos'), 0.05);
    near(usd('celesto-large'), 0.00133333);
    near(usd('celesto'), 0.00025);
    near(usd('boat'), 0.0006);
    near(usd('boat/from=warm'), 0.0006);
    near(usd('boat/from=gpu;cache=on'), 0.0006);
    near(usd('Checklane-8VCPU-Ubuntu-2404'), 0.008);
    near(usd('homemade-small', 'self-hosted', 'linux', 'x64'), 0.00054);
    near(usd('instabox-medium'), 0.00056667);
    near(usd('runcloud-standard-4'), 0.00138888);
    near(usd('starsling-ubuntu-26.04'), 0.008);
    near(usd('starsling-ubuntu-24.04-16'), 0.032);
    near(usd('starsling-review'), 0.004);
    near(usd('runloft-ubuntu-24.04'), 0.003);
    near(usd('runloft-ubuntu-24.04-arm-4cpu'), 0.0048);
    near(usd('runloft-windows-2025-8cpu'), 0.028);
    near(usd('runloft-macos-15'), 0.06);
    near(usd('monkci-ubuntu-24.04-4'), 0.008);
    near(usd('monkci-ubuntu-latest'), 0.064);
    near(usd('jog-max-8vcpu'), 0.0088);
    near(usd('fasterci-arm-large'), 0.012);
    near(usd('flamewill-4vcpu-16gb-ubuntu-2404'), 0.0022);
    near(usd('archil-ubuntu-24.04-8cpu'), 0.018);
    near(usd('homemade-nano'), 0.0002);
    near(usd('latchkey-medium'), 0.005);
    near(usd('latchkey-xlarge'), 0.02);
    near(usd('self-hosted', 'latchkey-large'), 0.01);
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
    assert.equal(priceOf(['nscloud-macos-tahoe-arm64-10x20']), null);
    assert.equal(priceOf(['self-hosted', 'depot-ubuntu-24.04-4']), null);
  });

  it("gives no price for a runner on terms a provider's list price leaves out", () => {
    assert.equal(priceOf(['blacksmith-4vcpu-ubuntu-2404;scheduling=flex']), null);
    assert.equal(priceOf(['avrea-ubuntu-24.04-4-vcpu-8gb']), null);
    assert.equal(priceOf(['groundbox-flex-4vcpu']), null);
    assert.equal(priceOf(['groundbox-32vcpu']), null);
    assert.equal(priceOf(['starsling-ubuntu-26.04-gpu/gpus=l4:1']), null);
    assert.equal(priceOf(['fasterci-arm-2xlarge']), null);
    assert.equal(priceOf(['instabox-medium-snapshot-warm']), null);
    assert.equal(priceOf(['bitrise-runner-linux-pool']), null);
    assert.equal(priceOf(['blaze/macos-26']), null);
    assert.equal(priceOf(['runjob-ubuntu-latest']), null);
    assert.equal(priceOf(['checklane-4vcpu-macos-26']), null);
    assert.equal(priceOf(['latchkey-integration-xl']), null);
    assert.equal(priceOf(['heaven-4vcpu-ubuntu-2404']), null);
  });

  it('names the day the prices were read and a page for each provider priced', () => {
    assert.match(PRICES.date, /^\d{4}-\d{2}-\d{2}$/);

    for (const [name, url] of PRICES.sources) assert.match(url, /^https:\/\//, name);

    const pages = new Map(PRICES.sources);

    assert.equal(PRICES.sources[0][0], 'GitHub');
    assert.equal(pages.get('Checklane'), 'https://checklane.sh/pricing');
    for (const unpriced of ['Bitrise', 'RunsOn', 'RunJob', 'Blaze', 'Incredibuild', 'Heaven'])
      assert.equal(pages.has(unpriced), false, unpriced);
  });
});

describe('costOf', () => {
  it('rounds a job up to a whole minute only where the provider bills that way', () => {
    assert.equal(costOf(0.2, { usdPerMinute: 0.006, wholeMinutes: true }), 0.006);
    assert.equal(costOf(2, { usdPerMinute: 0.01, wholeMinutes: true }), 0.02);
    assert.equal(costOf(2.1, { usdPerMinute: 0.01, wholeMinutes: true }), 0.03);
    assert.equal(costOf(0.5, { usdPerMinute: 0.008, wholeMinutes: false }), 0.004);
  });

  it("leaves a job's last 15 seconds or less unbilled at Namespace, past its first minute", () => {
    const price = priceOf(['nscloud-ubuntu-24.04-amd64-4x8'])!;
    const minutes = (seconds: number) => Math.round(costOf(seconds / 60, price) / 0.004);

    assert.deepEqual([30, 70, 75, 76, 150].map(minutes), [1, 1, 1, 2, 3]);
    assert.equal(priceOf(['warp-ubuntu-2404-x64-4x'])?.graceSeconds, undefined);
  });
});
