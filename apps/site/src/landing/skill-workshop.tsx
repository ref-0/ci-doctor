import { Button, Kbd } from '@ref0/ui';
import { ChevronIcon, CloseIcon, GitHubIcon, KnowledgeIcon, PauseIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import { type ComponentProps, useEffect, useRef, useState } from 'react';

import { afterLoad } from './after-load';
import type { Skill } from './skills';
import { SoundButton } from './sound-button';
import type { RadioState, Workshop } from './workshop/scene';
import { onWorkshopRest } from './workshop-rest';

/** A play mark, a triangle pointing right, drawn like the icon set's marks. */
function PlayMark(props: ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className="size-4" {...props}>
      <path d="M5 3.2v9.6a.6.6 0 0 0 .92.5l7.3-4.8a.6.6 0 0 0 0-1L5.92 2.7A.6.6 0 0 0 5 3.2Z" />
    </svg>
  );
}

/** A skip mark, a triangle against a bar, pointing right for the next track or flipped for the one before. */
function SkipMark({ back, ...props }: ComponentProps<'svg'> & { readonly back?: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      className={cn('size-4', back === true && '-scale-x-100')}
      {...props}
    >
      <path d="M3 3.6v8.8a.6.6 0 0 0 .93.5L10.4 8.5a.6.6 0 0 0 0-1L3.93 3.1A.6.6 0 0 0 3 3.6Z" />
      <rect x="11.2" y="3" width="1.8" height="10" rx=".6" />
    </svg>
  );
}

/**
 * The loading screen's arc: three jagged bolts along the lit belt, in a 100 by 20 box stretched to
 * the belt's lit length, each showing in turn so the current flickers as it runs to the crate.
 */
const arcs = [
  '0,10 7,6 13,13 21,8 28,12 36,5 44,14 52,7 60,12 67,6 75,13 83,8 91,12 100,10',
  '0,10 6,13 14,7 22,12 29,4 37,11 45,8 53,15 61,9 68,13 76,5 84,11 92,7 100,10',
  '0,10 8,8 15,12 23,5 31,14 38,9 46,12 54,6 62,13 70,9 78,12 86,6 93,13 100,10',
];

/**
 * The line round the key's hint that fills as the coated robot slows time: along the middle of a
 * stroke 1.5 px wide just inside the key's 20 px square, round its corners, from the middle of its
 * top, clockwise.
 */
const ringPath =
  'M10 .75H15.6A3.65 3.65 0 0 1 19.25 4.4V15.6A3.65 3.65 0 0 1 15.6 19.25H4.4A3.65 3.65 0 0 1 .75 15.6V4.4A3.65 3.65 0 0 1 4.4 .75Z';

/** How many charge cells light up under the belt as the workshop loads. */
const cells = 12;

/** The id of the home page's skills section, which Browse skills scrolls to where there's no workshop. */
export const skillsId = 'skills';

/** The workshop's code, three.js with it. The Worker's build leaves it out, as only the browser draws it. */
const sceneCode = () =>
  import.meta.env.SSR
    ? Promise.reject(new Error('The workshop draws only in the browser.'))
    : import('./workshop/scene');

/** Where the hero's Browse skills button asks the skills to show themselves. */
const browsing = new EventTarget();

/**
 * The hero's button to the skills: it takes the visitor to the workshop's shelf, the camera square
 * on to it with every skill's tag showing, or, where there's no workshop or it's still loading, down to the skills'
 * grid.
 */
export function BrowseSkills() {
  return (
    <Button
      variant="outline"
      size="lg"
      className="rounded-full"
      onClick={() => browsing.dispatchEvent(new Event('browse'))}
    >
      <KnowledgeIcon data-icon="inline-start" />
      Browse skills
    </Button>
  );
}

/**
 * The skills as a workshop, drawn in 3D from 768 px. ci-doctor's skills are books on a shelf in
 * the middle of the floor, under a lit SKILLS sign: hovering one slides it out, and clicking it,
 * or tabbing to its tag, opens it beside the shelf to read. The workshop opens on the shelf, square
 * on, in a prelude: two robots keep it, one up front and one at the back, now and then trading
 * places. The one up front waves and, in a bubble over its head, types out that any book opens;
 * the one at the back takes books down to read, or slips off behind the shelf and comes back with
 * its torch on. A camera drone plays over it, now and then zapping one with its laser, and the
 * visitor can pick up and throw the robots and the drone, until they press Enter the
 * workshop. Then the camera pulls back, and round the shelf, a belt of builds opens in chaos, racing builds off its end while a big pile of money burns,
 * until a robot puts the fire out with the extinguisher and the line settles, backed up, slow and
 * flaky. An arm lifts each build from the hopper onto the belt, a drone checks it at the gate while
 * a camera drone and a courier drone fly round the floor, and an arm stacks it in the bin,
 * whose elevator takes each full load away under a turning beacon. Once the cache is on, a press
 * stamps builds it has seen as cached so they skip the check, and a flaky build rides a retry loop
 * back to the start. ci-doctor measures the line and writes a plan; the workers read each skill's
 * book, build its upgrade at a workbench and fit it on the belt, and the line speeds up, until new
 * code breaks some of it and they mend it again. ci-doctor's console projects a hologram of where
 * that story is, with the line's numbers, its score and its plan. The page's theme is the time of day: light, the sun is up; dark,
 * it's night, and the lamps, the robots' headlamps and the switch box that turns the lights on and
 * off come into their own. The visitor can pick up and throw robots, tools, builds and upgrades,
 * and carry benches elsewhere, and, holding one, press F to use it: the hammer knocks, the wrench
 * tightens, the oil can oils, the extinguisher sprays, a robot giggles, tickled, or blows up,
 * tickled seven times quickly, the robot back from below in its coat slows time, everything but
 * the camera and the pointer going slow while F is held, its hand out, a line filling round F's
 * key as time slows, and a drone does its job, with F's hint by the pointer. Let go of, the
 * coated robot never falls: dropped, it floats down onto its feet; thrown, it brakes, hovers, and
 * flies off past the edge of the view, crossing it again and again, faster each time, shouting on
 * every pass, before it floats down to the floor. A click
 * pokes, tosses or flips what it's on, and a double click takes the camera close: it follows a
 * robot, a drone or a build as it moves; Back, a double click again, or a click on the floor,
 * takes it back. Close on the radio, its controls play, pause and change its
 * tracks, and on its dance track the robots drop their work to dance round it. The workshop is
 * silent until the visitor turns its sound on, with the sound button at its stage's foot or the
 * radio's play, and the radio plays over the workshop's own sounds. The hero's `BrowseSkills` brings the
 * visitor here and the camera to the shelf, square on. While the checks card's dialog is open over it, it rests: it stops drawing and falls
 * silent. three.js loads only here, once the page has loaded and the browser is idle
 * (`afterLoad`), the loading belt holding the workshop's place till then; below 768 px, and
 * where WebGL can't draw, there's nothing here; then, and while the workshop is still loading,
 * that button scrolls to the skills' grid, `skillsId`, instead.
 */
export function SkillWorkshop({ skills }: { readonly skills: ReadonlyArray<Skill> }) {
  const [flat, setFlat] = useState(false);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [sound, setSound] = useState(false);
  const [radio, setRadio] = useState<RadioState | null>(null);
  const [loading, setLoading] = useState({ share: 0, words: 'Fetching the workshop' });
  const stage = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const tipTitle = useRef<HTMLSpanElement>(null);
  const tipDetail = useRef<HTMLSpanElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const hintWords = useRef<HTMLSpanElement>(null);
  const hintRing = useRef<SVGSVGElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const spoken = useRef<HTMLSpanElement>(null);
  const unspoken = useRef<HTMLSpanElement>(null);
  const tags = useRef<Array<HTMLButtonElement | null>>([]);
  const panel = useRef<HTMLHeadingElement>(null);
  const workshop = useRef<Workshop | null>(null);

  useEffect(() => {
    const browse = () => {
      const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      const host = stage.current;
      const made = workshop.current;

      if (host === null || made === null || flat || getComputedStyle(host).display === 'none') {
        document.getElementById(skillsId)?.scrollIntoView({ behavior, block: 'start' });

        return;
      }

      host.scrollIntoView({ behavior, block: 'center' });
      made.browse();
    };

    browsing.addEventListener('browse', browse);

    return () => {
      browsing.removeEventListener('browse', browse);
    };
  }, [flat]);

  useEffect(() => {
    const host = stage.current;
    const icons = marks.current;
    const tipBox = tip.current;
    const tipHead = tipTitle.current;
    const tipBody = tipDetail.current;
    const hintBox = hint.current;
    const hintUse = hintWords.current;
    const hintRound = hintRing.current;
    const bubbleBox = bubble.current;
    const said = spoken.current;
    const unsaid = unspoken.current;
    if (
      host === null ||
      icons === null ||
      tipBox === null ||
      tipHead === null ||
      tipBody === null ||
      hintBox === null ||
      hintUse === null ||
      hintRound === null ||
      bubbleBox === null ||
      said === null ||
      unsaid === null ||
      !matchMedia('(min-width: 768px)').matches
    )
      return;

    let gone = false;
    let made: Workshop | undefined;
    let fetched = false;
    let fetching: number | undefined;
    const svgs = Array.from(icons.querySelectorAll('svg'));
    const reach = (share: number, words: string) => {
      if (!gone) setLoading((was) => ({ share: Math.max(was.share, share), words }));
    };

    const load = () => {
      const began = performance.now();
      fetching = window.setInterval(() => {
        if (fetched) return;

        reach(0.36 * (1 - Math.exp(-(performance.now() - began) / 2200)), 'Fetching the workshop');
      }, 120);
      void sceneCode()
        .then(async ({ openWorkshop }) => {
          fetched = true;
          window.clearInterval(fetching);
          made = await openWorkshop({
            host,
            skills: skills.map(({ name, words }, index) => ({
              name,
              words,
              icon: svgs[index] ?? null,
            })),
            labels: tags.current.filter((tag) => tag !== null),
            tip: { host: tipBox, title: tipHead, detail: tipBody },
            hint: { host: hintBox, words: hintUse, ring: hintRound },
            bubble: { host: bubbleBox, spoken: said, unspoken: unsaid },
            still: matchMedia('(prefers-reduced-motion: reduce)').matches,
            onFocus: (index) => {
              if (!gone) setOpen(index);
            },
            onSound: (on) => {
              if (!gone) setSound(on);
            },
            onRadio: (state) => {
              if (!gone) setRadio(state);
            },
            onProgress: reach,
          });

          if (gone) made.dispose();
          else {
            workshop.current = made;
            setReady(true);
          }
        })
        .catch(() => {
          if (!gone) setFlat(true);
        });
    };

    const callOff = afterLoad(load);

    return () => {
      gone = true;
      callOff();
      window.clearInterval(fetching);
      made?.dispose();
      workshop.current = null;
    };
  }, [skills]);

  useEffect(() => {
    if (!ready) return;

    return onWorkshopRest((on) => workshop.current?.rest(on));
  }, [ready]);

  useEffect(() => {
    if (open !== null) panel.current?.focus({ preventScroll: true });
  }, [open]);

  const shown = open === null ? undefined : skills[open];
  const ShownMark = shown?.icon;

  return (
    <>
      <div ref={marks} hidden>
        {skills.map(({ name, icon: Mark }) => (
          <Mark key={name} />
        ))}
      </div>
      <div className="relative">
        <div
          ref={stage}
          className={cn(
            'workshop relative left-1/2 hidden h-[30rem] w-screen -translate-x-1/2 lg:h-[38rem]',
            !flat && 'md:block',
          )}
        >
          <div
            role="progressbar"
            aria-label="Loading the workshop"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(loading.share * 100)}
            aria-valuetext={`${loading.words}, ${Math.round(loading.share * 100)}%`}
            aria-hidden={ready}
            className={cn(
              'workshop-loading pointer-events-none absolute inset-0 z-[5] grid items-start justify-items-center transition-opacity duration-500',
              ready && 'opacity-0',
            )}
          >
            <div className="flex w-[min(28rem,calc(100%-4rem))] flex-col gap-4">
              <div className="flex items-baseline justify-between gap-4 font-mono text-mono-s">
                <span className="text-muted-foreground">{loading.words}…</span>
                <span className="text-primary tabular-nums">
                  {Math.round(loading.share * 100)}%
                </span>
              </div>
              <div className="workshop-belt relative h-6 rounded-md">
                <div
                  className="workshop-belt-lit absolute inset-y-1 left-1 rounded-sm transition-[width] duration-300 ease-out"
                  style={{ width: `calc((100% - 0.5rem) * ${loading.share})` }}
                >
                  <svg
                    viewBox="0 0 100 20"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="workshop-arc absolute inset-x-0 -top-2.5 h-9 w-full overflow-visible"
                  >
                    {arcs.map((points) => (
                      <polyline key={points} points={points} />
                    ))}
                  </svg>
                </div>
                <div
                  className="workshop-crate absolute -top-5 size-6 rounded-md transition-[left] duration-300 ease-out"
                  style={{ left: `calc((100% - 1.5rem) * ${loading.share})` }}
                >
                  <span className="workshop-eye absolute top-2 left-1 h-1.5 w-1.5 rounded-full" />
                  <span className="workshop-eye absolute top-2 right-1 h-1.5 w-1.5 rounded-full" />
                  <span className="workshop-antenna absolute -top-2.5 left-1/2 h-2.5 w-px" />
                  {[0, 1, 2].map((spark) => (
                    <span
                      key={spark}
                      className="workshop-spark absolute -top-3 left-1/2 size-1 rounded-full"
                    />
                  ))}
                </div>
              </div>
              <div className="flex gap-1" aria-hidden="true">
                {Array.from({ length: cells }, (_, cell) => (
                  <span
                    key={cell}
                    className="workshop-cell h-1.5 flex-1 rounded-full"
                    data-lit={loading.share * cells >= cell + 1 ? '' : undefined}
                  />
                ))}
              </div>
            </div>
          </div>
          <div
            role="group"
            aria-label="ci-doctor's skills"
            className={cn(
              'pointer-events-none absolute inset-0 z-10 transition-opacity duration-300',
              !ready && 'opacity-0',
            )}
          >
            {skills.map(({ name }, index) => (
              <button
                key={name}
                ref={(tag) => {
                  tags.current[index] = tag;
                }}
                type="button"
                aria-expanded={open === index}
                aria-controls="workshop-skill"
                onClick={() => workshop.current?.focus(index)}
                onFocus={() => workshop.current?.point(index)}
                onBlur={() => workshop.current?.point(null)}
                className="workshop-tag absolute top-0 left-0 rounded-full px-2 py-0.5 font-mono text-mono-s whitespace-nowrap opacity-0 outline-none focus-visible:opacity-100 focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
              >
                {name}
              </button>
            ))}
          </div>
          <div
            ref={tip}
            hidden
            aria-hidden="true"
            className="workshop-tip pointer-events-none absolute top-0 left-0 z-20 flex max-w-72 flex-col gap-0.5 rounded-md px-2.5 py-1.5"
          >
            <span ref={tipTitle} className="text-body-s font-medium empty:hidden" />
            <span ref={tipDetail} className="text-caption text-muted-foreground" />
          </div>
          <div
            ref={bubble}
            hidden
            aria-hidden="true"
            className="workshop-bubble pointer-events-none absolute top-0 left-0 z-20 w-max max-w-64 rounded-xl px-3.5 pt-2.5 pb-3 font-mono text-mono-m"
          >
            <span ref={spoken} />
            <span ref={unspoken} className="text-transparent" />
          </div>
          <div
            ref={hint}
            hidden
            aria-hidden="true"
            className="workshop-tip pointer-events-none absolute top-0 left-0 z-20 flex items-center gap-1.5 rounded-md py-1 pr-2.5 pl-1"
          >
            <span className="relative inline-flex">
              <Kbd className="peer">F</Kbd>
              <svg
                ref={hintRing}
                viewBox="0 0 20 20"
                fill="none"
                className="workshop-ring absolute inset-0 size-5 motion-safe:transition-[translate] motion-safe:duration-75 motion-safe:ease-out peer-data-held:translate-y-px"
              >
                <path pathLength={1} d={ringPath} className="workshop-ring-edge" />
                <path pathLength={1} d={ringPath} className="workshop-ring-line" />
              </svg>
            </span>
            <span ref={hintWords} className="text-body-s font-medium" />
          </div>
          <div
            aria-hidden="true"
            className={cn(
              'workshop-lip pointer-events-none absolute inset-x-0 bottom-0 transition-opacity duration-500',
              (!ready || entered || open !== null) && 'opacity-0',
            )}
          />
          {ready && !flat && <SoundButton on={sound} turn={(on) => workshop.current?.sound(on)} />}
          <section
            aria-label="The radio"
            className={cn(
              'workshop-panel absolute top-1/2 right-6 z-30 flex w-[18rem] max-w-[calc(100%-3rem)] -translate-y-1/2 flex-col gap-3 rounded-lg p-4 transition-[opacity,translate] duration-300 ease-(--ease-snappy) max-lg:top-auto max-lg:right-1/2 max-lg:bottom-6 max-lg:translate-x-1/2 max-lg:translate-y-0',
              radio === null &&
                'pointer-events-none translate-x-4 opacity-0 max-lg:translate-x-1/2 max-lg:translate-y-4',
            )}
          >
            <div className="flex flex-col gap-0.5">
              <span className="font-mono text-mono-s text-muted-foreground">
                {radio?.playing === true ? 'On air' : 'Radio'}
              </span>
              <span className="text-h3">{radio?.tracks[radio.track] ?? ''}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Previous track"
                onClick={() => workshop.current?.radio.step(-1)}
              >
                <SkipMark back aria-hidden="true" />
              </Button>
              <Button
                size="icon"
                aria-label={radio?.playing === true ? 'Pause' : 'Play'}
                onClick={() => workshop.current?.radio.play(radio?.playing !== true)}
              >
                {radio?.playing === true ? (
                  <PauseIcon aria-hidden="true" />
                ) : (
                  <PlayMark aria-hidden="true" />
                )}
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Next track"
                onClick={() => workshop.current?.radio.step(1)}
              >
                <SkipMark aria-hidden="true" />
              </Button>
            </div>
            <ol className="flex flex-col">
              {radio?.tracks.map((name, index) => (
                <li key={name}>
                  <button
                    type="button"
                    aria-current={index === radio.track ? 'true' : undefined}
                    onClick={() => workshop.current?.radio.choose(index)}
                    className="flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-body-s text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid aria-[current]:font-medium aria-[current]:text-foreground"
                  >
                    <span className="w-4 font-mono text-mono-s">{index + 1}</span>
                    {name}
                  </button>
                </li>
              ))}
            </ol>
          </section>
          <section
            id="workshop-skill"
            aria-label={shown === undefined ? undefined : `${shown.name} skill`}
            className={cn(
              'workshop-panel absolute top-1/2 right-6 z-30 flex w-[24rem] max-w-[calc(100%-3rem)] -translate-y-1/2 flex-col gap-3 rounded-lg p-5 text-left transition-[opacity,translate] duration-300 ease-(--ease-snappy) max-lg:top-auto max-lg:right-1/2 max-lg:bottom-6 max-lg:translate-x-1/2 max-lg:translate-y-0',
              shown === undefined &&
                'pointer-events-none translate-x-4 opacity-0 max-lg:translate-x-1/2 max-lg:translate-y-4',
            )}
          >
            {shown !== undefined && ShownMark !== undefined && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <h3
                    ref={panel}
                    tabIndex={-1}
                    className="flex items-center gap-2 text-h3 outline-none"
                  >
                    <ShownMark aria-hidden="true" className="size-5 shrink-0" />
                    {shown.name}
                  </h3>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Close"
                    onClick={() => {
                      const was = open;
                      workshop.current?.focus(null);

                      if (was !== null) tags.current[was]?.focus({ preventScroll: true });
                    }}
                  >
                    <CloseIcon aria-hidden="true" />
                  </Button>
                </div>
                <p className="text-body-m text-muted-foreground [text-wrap:pretty]">
                  {shown.words}
                </p>
                <a
                  href={shown.page}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 rounded-sm text-body-s font-medium text-link underline-offset-[0.15em] outline-none hover:underline focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
                >
                  <GitHubIcon aria-hidden="true" className="size-4" />
                  Read the skill on GitHub
                </a>
              </>
            )}
          </section>
        </div>
        <Button
          size="lg"
          inert={!ready || entered || open !== null}
          onClick={() => {
            workshop.current?.enter();
            setEntered(true);
          }}
          className={cn(
            'absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 rounded-full shadow-lg transition-opacity duration-300',
            !flat && 'md:inline-flex',
            (!ready || entered || open !== null) && 'pointer-events-none opacity-0',
          )}
        >
          Enter the workshop
          <ChevronIcon data-icon="inline-end" />
        </Button>
      </div>
    </>
  );
}
