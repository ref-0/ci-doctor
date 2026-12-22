import { Button, Kbd, Tooltip, TooltipContent, TooltipTrigger } from '@ref0/ui';
import { ChevronIcon, CloseIcon, GitHubIcon, KnowledgeIcon, PauseIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import { type ComponentProps, type KeyboardEvent, useEffect, useRef, useState } from 'react';

import { afterLoad } from './after-load';
import type { Skill } from './skills';
import { SoundButton } from './sound-button';
import type { RadioState, Shelf, Stage, Workshop } from './workshop/stage';
import { onWorkshopRest } from './workshop-rest';

/** A play mark, a triangle pointing right, drawn like the icon set's marks. */
function PlayMark(props: ComponentProps<'svg'>) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className="size-4" {...props}>
      <path d="M5 3.2v9.6a.6.6 0 0 0 .92.5l7.3-4.8a.6.6 0 0 0 0-1L5.92 2.7A.6.6 0 0 0 5 3.2Z" />
    </svg>
  );
}

interface SkipMarkProps extends ComponentProps<'svg'> {
  readonly back?: boolean;
}

/** A skip mark, a triangle against a bar, pointing right for the next track or flipped for the one before. */
function SkipMark({ back, ...props }: SkipMarkProps) {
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

/** A build choice shared by the Worker and browser. Only workshop mode bundles the full floor. */
const full = import.meta.env.MODE === 'workshop';

const keyHint =
  'workshop-tip touch-none items-center gap-1.5 rounded-md py-1 pr-2.5 pl-1 text-body-s font-medium enabled:pointer-events-auto pointer-coarse:min-h-11';

const fetchingWords = full ? 'Fetching the workshop' : 'Fetching the skills';

const sceneCode = async (): Promise<(stage: Stage) => Promise<Shelf | Workshop>> => {
  if (import.meta.env.SSR) throw new Error('The shelf draws only in the browser.');

  return full
    ? (await import('./workshop/scene')).openWorkshop
    : (await import('./workshop/opening')).openShelf;
};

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

interface SkillWorkshopProps {
  readonly skills: ReadonlyArray<Skill>;
}

/**
 * The skills as books on a shelf. Only the browser loads the scene, after the page has settled
 * and only while the stage fits. The two views share their book tags, reading panel, fallback
 * grid and pause while the checks dialog is open. Workshop mode also has a floor and a radio.
 */
export function SkillWorkshop({ skills }: SkillWorkshopProps) {
  const [flat, setFlat] = useState(false);
  const [wide, setWide] = useState(false);
  const [workshop, setWorkshop] = useState<Shelf | Workshop | null>(null);
  const ready = workshop !== null;
  const [entered, setEntered] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [sound, setSound] = useState(false);
  const [radio, setRadio] = useState<RadioState | null>(null);
  const [loading, setLoading] = useState({ share: 0, words: fetchingWords });
  const stage = useRef<HTMLDivElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const tipTitle = useRef<HTMLSpanElement>(null);
  const tipDetail = useRef<HTMLSpanElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const hintWords = useRef<HTMLSpanElement>(null);
  const hintRing = useRef<SVGSVGElement>(null);
  const hintArms = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const spoken = useRef<HTMLSpanElement>(null);
  const unspoken = useRef<HTMLSpanElement>(null);
  const tags = useRef<Array<HTMLButtonElement | null>>([]);
  const tiles = useRef<Array<HTMLButtonElement | null>>([]);
  const panel = useRef<HTMLHeadingElement>(null);
  const controls = ready && 'enter' in workshop ? workshop : null;

  useEffect(() => {
    const desktop = matchMedia('(min-width: 768px)');
    const fit = () => setWide(desktop.matches);
    fit();
    desktop.addEventListener('change', fit);

    return () => desktop.removeEventListener('change', fit);
  }, []);

  useEffect(() => {
    const browse = () => {
      const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      const host = stage.current;

      if (host === null || workshop === null || flat || getComputedStyle(host).display === 'none') {
        document.getElementById(skillsId)?.scrollIntoView({ behavior, block: 'start' });

        return;
      }

      host.scrollIntoView({ behavior, block: 'center' });
      workshop.browse();
    };

    browsing.addEventListener('browse', browse);

    return () => {
      browsing.removeEventListener('browse', browse);
    };
  }, [flat, workshop]);

  useEffect(() => {
    const host = stage.current;
    const icons = marks.current;
    const tipBox = tip.current;
    const tipHead = tipTitle.current;
    const tipBody = tipDetail.current;
    const hintBox = hint.current;
    const hintUse = hintWords.current;
    const hintRound = hintRing.current;
    const armAction = hintArms.current;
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
      armAction === null ||
      bubbleBox === null ||
      said === null ||
      unsaid === null ||
      !wide ||
      flat
    )
      return;

    let gone = false;
    let made: Shelf | Workshop | undefined;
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

        reach(0.36 * (1 - Math.exp(-(performance.now() - began) / 2200)), fetchingWords);
      }, 120);
      void sceneCode()
        .then(async (openScene) => {
          if (gone) return;
          fetched = true;
          window.clearInterval(fetching);
          made = await openScene({
            host,
            skills: skills.map(({ name, words }, index) => ({
              name,
              words,
              icon: svgs[index] ?? null,
            })),
            labels: tags.current.filter((tag) => tag !== null),
            tip: { host: tipBox, title: tipHead, detail: tipBody },
            hint: { host: hintBox, words: hintUse, ring: hintRound, arms: armAction },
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
          else setWorkshop(made);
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
      setWorkshop(null);
      setOpen(null);
      setEntered(false);
      setSound(false);
      setRadio(null);
      setLoading({ share: 0, words: fetchingWords });
    };
  }, [skills, wide, flat]);

  useEffect(() => {
    if (workshop === null) return;

    return onWorkshopRest(workshop.rest);
  }, [workshop]);

  const shown = open === null ? undefined : skills[open];
  const ShownMark = shown?.icon;
  const reading = shown !== undefined;

  // Enter the reader once. Paging must leave focus on the control being used.
  useEffect(() => {
    if (reading) panel.current?.focus({ preventScroll: true });
  }, [reading]);

  const chooseBook = (index: number, keyboard = false) => {
    const next = (index + skills.length) % skills.length;
    workshop?.focus(next);

    if (keyboard) tiles.current[next]?.focus({ preventScroll: true });
  };

  const closeBook = () => {
    workshop?.focus(null);

    if (open !== null) tags.current[open]?.focus({ preventScroll: true });
  };

  const browseBooks = (event: KeyboardEvent) => {
    if (open === null || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey)
      return;

    let next: number;

    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        closeBook();

        return;
      case 'ArrowLeft':
        next = open - 1;
        break;
      case 'ArrowRight':
        next = open + 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = skills.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    chooseBook(next, true);
  };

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
          onKeyDownCapture={browseBooks}
          className={cn(
            'workshop relative left-1/2 hidden w-screen -translate-x-1/2',
            full ? 'h-[30rem] lg:h-[38rem]' : 'h-[clamp(22rem,min(44vw,84svh_-_12rem),38rem)]',
            !flat && 'md:block',
          )}
        >
          <div
            role="progressbar"
            aria-label={full ? 'Loading the workshop' : 'Loading the skills shelf'}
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
            inert={!ready}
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
                onClick={() => workshop?.focus(index)}
                onFocus={() => workshop?.point(index)}
                onBlur={() => workshop?.point(null)}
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
            className="group pointer-events-none absolute top-0 left-0 z-20 flex w-max flex-col items-start gap-1.5 data-left:items-end"
          >
            <button
              type="button"
              aria-keyshortcuts="F"
              disabled={full}
              className={cn(keyHint, 'flex')}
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
              <span ref={hintWords} />
            </button>
            <button
              type="button"
              aria-keyshortcuts="G"
              className={cn(keyHint, 'hidden group-data-drone:flex')}
            >
              <Kbd>G</Kbd>
              <span ref={hintArms} />
            </button>
          </div>
          <div
            aria-hidden="true"
            className={cn(
              'workshop-lip pointer-events-none absolute inset-x-0 bottom-0 z-[1] transition-opacity duration-500',
              (!ready || entered || open !== null) && 'opacity-0',
            )}
          />
          {full && ready && !flat && <SoundButton on={sound} turn={(on) => controls?.sound(on)} />}
          {full && (
            <section
              inert={radio === null}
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
                  onClick={() => controls?.radio.step(-1)}
                >
                  <SkipMark back aria-hidden="true" />
                </Button>
                <Button
                  size="icon"
                  aria-label={radio?.playing === true ? 'Pause' : 'Play'}
                  onClick={() => controls?.radio.play(radio?.playing !== true)}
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
                  onClick={() => controls?.radio.step(1)}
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
                      onClick={() => controls?.radio.choose(index)}
                      className="flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-body-s text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid aria-[current]:font-medium aria-[current]:text-foreground"
                    >
                      <span className="w-4 font-mono text-mono-s">{index + 1}</span>
                      {name}
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section
            id="workshop-skill"
            inert={shown === undefined}
            aria-live="polite"
            aria-label={shown === undefined ? undefined : `${shown.name} skill`}
            className={cn(
              'workshop-panel absolute top-1/2 z-30 flex w-[24rem] -translate-y-1/2 flex-col gap-3 rounded-lg p-5 text-left transition-[opacity,translate] duration-300 ease-(--ease-snappy) motion-reduce:transition-none',
              full
                ? 'right-6 max-w-[calc(100%-3rem)] max-lg:top-auto max-lg:right-1/2 max-lg:bottom-24 max-lg:translate-x-1/2 max-lg:translate-y-0'
                : 'left-1/2 -mt-4 max-w-[calc(50%-1.5rem)]',
              shown === undefined && 'pointer-events-none translate-x-4 opacity-0',
              full && shown === undefined && 'max-lg:translate-x-1/2 max-lg:translate-y-4',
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
                  <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={closeBook}>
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
          {open !== null && ready && (
            <nav
              aria-label="Browse books"
              className={cn(
                'workshop-books absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1',
                full && 'max-lg:max-w-[calc(100%-10rem)]',
              )}
            >
              <Button
                size="icon"
                variant="ghost"
                aria-label="Previous book"
                onClick={() => chooseBook(open - 1)}
              >
                <ChevronIcon className="size-5 -scale-x-100" aria-hidden="true" />
              </Button>
              {skills.map(({ name, icon: Mark }, index) => {
                const [cloth, foil] = workshop.coverColours(index);

                return (
                  <Tooltip key={name}>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          ref={(tile) => {
                            tiles.current[index] = tile;
                          }}
                          aria-label={name}
                          aria-current={open === index ? 'true' : undefined}
                          aria-controls="workshop-skill"
                          tabIndex={open === index ? 0 : -1}
                          className="workshop-book"
                          onClick={() => chooseBook(index)}
                        />
                      }
                    >
                      <span style={{ backgroundColor: cloth, borderBottomColor: foil }}>
                        <Mark aria-hidden="true" className="size-[58%]" />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent className="font-mono">{name}</TooltipContent>
                  </Tooltip>
                );
              })}
              <Button
                size="icon"
                variant="ghost"
                aria-label="Next book"
                onClick={() => chooseBook(open + 1)}
              >
                <ChevronIcon className="size-5" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </div>
        {full && (
          <Button
            size="lg"
            inert={!ready || entered || open !== null}
            onClick={() => {
              controls?.enter();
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
        )}
      </div>
    </>
  );
}
