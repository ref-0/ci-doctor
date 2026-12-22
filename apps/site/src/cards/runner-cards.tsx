import type { ReactNode } from 'react';

import {
  againstGithub,
  BENCH,
  measuredOf,
  medianOf,
  medianWords,
  metrics,
} from '../runners/bench/bench';
import { COMPARED_VCPUS } from '../runners/catalogue';
import { logos } from '../runners/logos';
import {
  answerTo,
  billedWords,
  type Need,
  needs,
  perMinuteWords,
  type Runner,
  runners,
  systemWords,
} from '../runners/runners';
import { Box, C, Footer, Frame, MONO, Strong } from './draw';

/** Every mark as a `data:` URL, by its file's name less the ending, which is its provider's id. */
const marks: ReadonlyMap<string, string> = new Map(
  Object.entries(
    import.meta.glob<string>('../runners/logos/*.{svg,png}', {
      query: '?inline',
      import: 'default',
      eager: true,
    }),
  ).map(([path, src]) => [path.replace(/^.*\/|\.\w+$/g, ''), src]),
);

/** The tile under a mark with no ground of its own. */
const grounds = { own: 'transparent', light: '#ffffff', dark: '#0a0a0a' } as const;

interface MarkProps {
  readonly id: string;
  readonly size: number;
}

/** A provider's mark on its square tile, as the pages draw it. */
function Mark({ id, size }: MarkProps) {
  const src = marks.get(id);
  const ground = logos.get(id)?.ground ?? 'own';
  const inner = ground === 'own' ? size : Math.round(size * 0.72);

  return (
    <Box
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.22),
        background: src === undefined ? C.line : grounds[ground],
        border: `1px solid ${C.line}`,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {src !== undefined && (
        <img src={src} width={inner} height={inner} alt="" style={{ objectFit: 'contain' }} />
      )}
    </Box>
  );
}

const priced = runners.flatMap(({ usdAt4 }) => (usdAt4 === null ? [] : [usdAt4]));

/** The Runners page's card: what the page is, over every provider's mark. */
export function RunnersCard() {
  return (
    <Frame path="/runners">
      <Box style={{ flexGrow: 1, flexDirection: 'column', justifyContent: 'center', gap: 34 }}>
        <Box style={{ flexDirection: 'column', gap: 14 }}>
          <Box style={{ fontSize: 68, fontWeight: 700, letterSpacing: -1.5 }}>
            Runners for GitHub Actions
          </Box>
          <Box style={{ fontSize: 32, color: C.muted }}>
            Prices, billing, features and benchmarks, side by side.
          </Box>
        </Box>
        <Box style={{ flexWrap: 'wrap', gap: 14 }}>
          {runners.map(({ id }) => (
            <Mark key={id} id={id} size={64} />
          ))}
        </Box>
      </Box>
      <Footer
        left={
          <>
            <Strong>{runners.length}</Strong>&nbsp;providers
          </>
        }
        right={
          <>
            {COMPARED_VCPUS} vCPUs from&nbsp;<Strong>{perMinuteWords(Math.min(...priced))}</Strong>
            &nbsp;to&nbsp;<Strong>{perMinuteWords(Math.max(...priced))}</Strong>&nbsp;per min
          </>
        }
      />
    </Frame>
  );
}

/** The needs a provider's card can name, the ones that set providers apart, in the order it names them. */
const named: ReadonlyArray<Need> = [
  'arm64',
  'macos',
  'windows',
  'gpu',
  'docker',
  'disks',
  'cache',
  'ssh',
  'ips',
  'own',
  'mcp',
];

/** How many a card has room for. */
const NAMED = 5;

const tick =
  'data:image/svg+xml;base64,' +
  btoa(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
  );

interface HasProps {
  readonly children: ReactNode;
}

/** One thing a provider has: a tick and its words, in a tile. */
function Has({ children }: HasProps) {
  return (
    <Box
      style={{
        alignItems: 'center',
        gap: 10,
        padding: '10px 18px 10px 14px',
        borderRadius: 10,
        border: `1px solid ${C.line}`,
        background: C.raised,
        fontSize: 26,
      }}
    >
      <img src={tick} width={24} height={24} alt="" />
      {children}
    </Box>
  );
}

const redis = metrics.find(({ key }) => key === 'redisBuildSec');

/** How a provider's x64 Linux runner built Redis against GitHub's, where runnersbench measured it. */
const buildTimes = (runner: Runner) => {
  const [first] = measuredOf(runner.id);
  if (first === undefined || redis === undefined || first.system !== 'linux') return null;

  return againstGithub(first, redis);
};

interface FigureProps {
  readonly value: string;
  readonly words: string;
}

/** A number set large over what it's of. */
function Figure({ value, words }: FigureProps) {
  return (
    <Box style={{ flexDirection: 'column', gap: 6 }}>
      <Box style={{ fontFamily: MONO, fontSize: 68, letterSpacing: -2 }}>{value}</Box>
      <Box style={{ fontSize: 26, color: C.muted }}>{words}</Box>
    </Box>
  );
}

interface RunnerCardProps {
  readonly runner: Runner;
}

/** One provider's card: its mark and name, its price and how its runner measured, and what it has. */
export function RunnerCard({ runner }: RunnerCardProps) {
  const has = named
    .filter((need) => answerTo(runner, need) === 'yes')
    .slice(0, NAMED)
    .flatMap((need) => needs.flatMap((each) => (each.key === need ? [each.words] : [])));
  const times = buildTimes(runner);
  const billed = billedWords(runner);
  const noPrice = runner.usdAt4 === null ? 'No list price' : undefined;
  const systems = (['linux', 'linuxArm', 'windows', 'macos'] as const).filter(
    (system) => runner.runs[system] === true,
  );

  return (
    <Frame path={`/runners/${runner.id}`}>
      <Box
        style={{
          flexGrow: 1,
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 30,
          paddingTop: 14,
        }}
      >
        <Box style={{ alignItems: 'center', gap: 22 }}>
          <Mark id={runner.id} size={76} />
          <Box style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2 }}>{runner.name}</Box>
        </Box>
        <Box style={{ gap: 72 }}>
          {runner.usdAt4 !== null && (
            <Figure
              value={perMinuteWords(runner.usdAt4)}
              words={`per min, ${COMPARED_VCPUS}-vCPU Linux${runner.armOnly ? ' arm64' : ''}`}
            />
          )}
          {times !== null && <Figure value={`${times.toFixed(1)}×`} words="GitHub’s build speed" />}
        </Box>
        {has.length > 0 && (
          <Box style={{ flexWrap: 'wrap', gap: 12 }}>
            {has.map((words) => (
              <Has key={words}>{words}</Has>
            ))}
          </Box>
        )}
      </Box>
      <Footer
        left={
          systems.length === 0
            ? 'Runners for GitHub Actions'
            : systems.map((system) => systemWords[system]).join(' · ')
        }
        right={billed === undefined ? noPrice : `Billed ${billed}`}
      />
    </Frame>
  );
}

interface BarProps {
  readonly share: number;
}

/** A measured build as a bar: the quickest of those compared is full, the rest as much shorter as they're slower. */
function Bar({ share }: BarProps) {
  return (
    <Box style={{ width: '100%', height: 10, borderRadius: 5, background: C.line }}>
      <Box
        style={{
          width: `${Math.max(4, Math.round(share * 100))}%`,
          height: 10,
          borderRadius: 5,
          background: C.muted,
        }}
      />
    </Box>
  );
}

interface ComparedCardProps {
  readonly picked: ReadonlyArray<Runner>;
}

/** Two to four providers side by side: each one's mark, name, price and how long its runner took a build. */
export function ComparedCard({ picked }: ComparedCardProps) {
  const builds = picked.map((runner) => {
    const [first] = measuredOf(runner.id);

    return first === undefined || first.system !== 'linux'
      ? null
      : medianOf(first, 'redisBuildSec');
  });
  const quickest = Math.min(...builds.flatMap((build) => (build === null ? [] : [build])));
  const cheapest = Math.min(...picked.flatMap(({ usdAt4 }) => (usdAt4 === null ? [] : [usdAt4])));
  const wide = picked.length <= 2;

  return (
    <Frame path="/runners">
      <Box style={{ flexGrow: 1, alignItems: 'center' }}>
        <Box style={{ flexGrow: 1, minWidth: 0, alignItems: 'stretch', gap: 20 }}>
          {picked.map((runner, at) => {
            const build = builds[at] ?? null;

            return (
              <Box
                key={runner.id}
                style={{
                  flex: 1,
                  minWidth: 0,
                  flexDirection: 'column',
                  gap: 22,
                  padding: 26,
                  borderRadius: 16,
                  border: `1px solid ${C.line}`,
                  background: C.raised,
                }}
              >
                <Box style={{ alignItems: 'center', gap: 14 }}>
                  <Mark id={runner.id} size={wide ? 56 : 44} />
                  <Box style={{ fontSize: wide ? 44 : 30, fontWeight: 700 }}>{runner.name}</Box>
                </Box>
                <Box style={{ flexDirection: 'column', gap: 4 }}>
                  <Box
                    style={{
                      fontFamily: MONO,
                      fontSize: wide ? 60 : 40,
                      letterSpacing: -1,
                      color: runner.usdAt4 === cheapest ? C.ink : C.muted,
                    }}
                  >
                    {runner.usdAt4 === null ? '–' : perMinuteWords(runner.usdAt4)}
                  </Box>
                  <Box style={{ fontSize: 22, color: C.faint, whiteSpace: 'nowrap' }}>
                    {runner.usdAt4 === null
                      ? 'no list price'
                      : runner.billedBy === undefined
                        ? 'per minute'
                        : `billed per ${runner.billedBy}`}
                  </Box>
                </Box>
                <Box style={{ flexDirection: 'column', gap: 10 }}>
                  <Box style={{ fontSize: 22, color: C.muted }}>
                    {build === null ? 'Build not measured' : `Build in ${medianWords(build)} s`}
                  </Box>
                  <Bar share={build === null ? 0 : quickest / build} />
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
      <Footer
        left={`${COMPARED_VCPUS}-vCPU Linux, list price per min`}
        right={`Benchmarks by ${BENCH.name}`}
      />
    </Frame>
  );
}
