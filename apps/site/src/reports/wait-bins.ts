/** Where the wait histogram's bars split, in minutes: <2, 2–5, 5–10, 10–20, 20–40, 40–60, 60+. */
const EDGES = [2, 5, 10, 20, 40, 60] as const;

/** One bar of the wait histogram: its range in minutes, as words, and how many repos wait in it. */
export interface WaitBin {
  readonly label: string;
  readonly count: number;
}

/** The bar a wait falls in: its range takes its lower edge and not its upper. */
export const binOf = (wait: number) => {
  const index = EDGES.findIndex((edge) => wait < edge);

  return index === -1 ? EDGES.length : index;
};

/** The words under a bar, short enough for a phone: "<2", "2–5" or "60+", in minutes. */
const labelOf = (index: number) => {
  if (index === 0) return `<${EDGES[0]}`;

  if (index === EDGES.length) return `${EDGES[EDGES.length - 1]}+`;

  return `${EDGES[index - 1]}–${EDGES[index]}`;
};

/** Repos' PR waits counted into the histogram's bars, fastest first, an empty bar kept as 0. */
export const waitBins = (waits: ReadonlyArray<number>): ReadonlyArray<WaitBin> =>
  Array.from({ length: EDGES.length + 1 }, (_, index) => ({
    label: labelOf(index),
    count: waits.filter((wait) => binOf(wait) === index).length,
  }));
