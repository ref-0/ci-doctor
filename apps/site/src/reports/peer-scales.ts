/**
 * The scorer's fit of the PR wait p50 to lines of code, over 219 repos, as `expectedWait` in
 * ci-doctor's `scorer/src/score.ts` has it: minutes at 100,000 lines, the power it grows by, and the
 * least it expects. Change them together.
 */
export const waitFit = { at100k: 10.9, power: 0.23, least: 2 } as const;

/** The PR wait p50 expected for a repo of `lines` lines, in minutes, by the scorer's fit. */
export const expectedWait = (lines: number) =>
  Math.max(waitFit.least, waitFit.at100k * (lines / 100_000) ** waitFit.power);

/** A log axis: its span and the round values it marks. */
export interface LogAxis {
  readonly low: number;
  readonly high: number;
  readonly ticks: ReadonlyArray<number>;
}

/** Minutes' round values in each decade: 1, 2 and 5 minutes, then 10, 20 and 50. */
const MINUTE_STEPS = [1, 2, 5];

/**
 * A log axis over every value of `values`, from the round value at or under the least to the one
 * at or over the most, with each round value between marked. Values under or at zero are left out.
 */
const logAxisOf = (values: ReadonlyArray<number>, steps: ReadonlyArray<number>): LogAxis => {
  const shown = values.filter((value) => value > 0 && Number.isFinite(value));
  const least = shown.length === 0 ? 1 : Math.min(...shown);
  const most = Math.max(...shown, least * 2);
  const round = Array.from(
    { length: Math.ceil(Math.log10(most)) - Math.floor(Math.log10(least)) + 2 },
    (_, step) => 10 ** (Math.floor(Math.log10(least)) - 1 + step),
  ).flatMap((decade) => steps.map((at) => Number((decade * at).toPrecision(2))));
  const low = round.findLast((value) => value <= least) ?? least;
  const high = round.find((value) => value >= most) ?? most;

  return { low, high, ticks: round.filter((value) => value >= low && value <= high) };
};

/** A log axis of minutes over `values`, marked at 1, 2 and 5 of each decade. */
export const minutesAxis = (values: ReadonlyArray<number>) => logAxisOf(values, MINUTE_STEPS);

/** A log axis of any amount over `values`, dollars or seconds, marked at 1, 2 and 5 of each decade. */
export const amountAxis = minutesAxis;

/** Where `value` sits along `axis`, from 0 at its low end to 1 at its high, held inside. */
export const placeOn = (axis: LogAxis, value: number) =>
  Math.min(
    1,
    Math.max(
      0,
      (Math.log(Math.max(value, axis.low)) - Math.log(axis.low)) /
        (Math.log(axis.high) - Math.log(axis.low)),
    ),
  );

/** Whether a round value is a decade's, 1, 10, 100 or 1M, which a phone's narrow axis keeps alone. */
export const isDecade = (value: number) => Math.log10(value) % 1 === 0;

/** A tick of minutes as the axis says it: "0.5", "2", "50". */
export const minutesTick = (minutes: number) => `${minutes}`;

/** A tick of lines as the axis says it: "300k", "1M", "30M". */
export const linesTick = (lines: number) => {
  if (lines >= 1e6) return `${lines / 1e6}M`;

  if (lines >= 1e3) return `${lines / 1e3}k`;

  return `${lines}`;
};

/** How a tick's label sits on its mark: the first reads on from it, the last up to it, the rest centred. */
export const tickShift = (index: number, count: number) => {
  if (index === 0) return 'translateX(0)';

  if (index === count - 1) return 'translateX(-100%)';

  return 'translateX(-50%)';
};

/** How a label over a mark `at` of the way across sits: centred, or held inside near either end. */
export const labelShift = (at: number) => {
  if (at > 0.85) return 'translateX(-100%)';

  if (at < 0.15) return 'translateX(0)';

  return 'translateX(-50%)';
};
