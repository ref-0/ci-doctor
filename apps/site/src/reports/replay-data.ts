/** One job of one sampled PR run, its times in minutes from the run's start. */
export interface RunJob {
  readonly name: string;
  /** The job ids it needs, as the workflow names them: not its siblings' display names. */
  readonly needs: ReadonlyArray<string>;
  /** When every job it needs had ended. */
  readonly readyMin: number;
  /** When GitHub created it, which can be after it was ready. */
  readonly createdMin: number;
  readonly startMin: number;
  readonly endMin: number;
  readonly blockedMin: number;
  /** How long after it was ready GitHub created it. */
  readonly hiddenMin: number;
  /** How long it waited for a runner, from created to started. */
  readonly queueMin: number;
  /** How long it ran, from started to ended, setup included. */
  readonly workMin: number;
  /** How much of its run its setup steps took: checkout, installs, caches. */
  readonly setupMin: number;
}

/** One sampled PR run: its span, the jobs on the path that set it, and every job's times. */
export interface SampledRun {
  readonly id: number;
  /** Whether its jobs fit the workflows' job graph. */
  readonly fits: boolean;
  readonly spanMin: number;
  /** The jobs, in order, on the chain that set its span. */
  readonly path: ReadonlyArray<string>;
  /** The job that held back the most job time downstream in this run. */
  readonly topBlocker?: string | null;
  readonly jobs: ReadonlyArray<RunJob>;
}

/** One job on the chain that sets the wait, as the sampled runs that share the chain took it. */
export interface ChainJob {
  readonly name: string;
  readonly minutes: number;
  readonly share: number;
  readonly blockedMin: number;
  readonly hiddenMin: number;
  readonly queueMin: number;
  readonly workMin: number;
  readonly setupMin: number;
}

/** A job that held others back: in how many runs it was the top one, and how much it held. */
export interface TopBlocker {
  readonly name: string;
  /** In how many of the sampled runs it was the top blocker. */
  readonly runs: number;
  /** How many jobs waited on it. */
  readonly heldJobs: number;
  readonly jobs: number;
  readonly tookMin: number;
  /** The job minutes held back behind it. */
  readonly heldJobMin: number;
}

/**
 * The job graph the scorer read from the PR runs it sampled, with each run's jobs. Older scorers
 * wrote fewer fields, and the oldest none, so each is optional to read.
 */
export interface JobGraph {
  readonly runsSampled?: number;
  readonly runsUsed?: number;
  readonly workflows?: ReadonlyArray<string>;
  readonly jobs?: number;
  readonly pathMinP50?: number | null;
  readonly pathJobsP50?: number | null;
  readonly queueMinP50?: number | null;
  readonly setupInPathMinP50?: number | null;
  readonly chain?: ReadonlyArray<ChainJob>;
  readonly chainRuns?: number;
  readonly topBlockers?: ReadonlyArray<TopBlocker>;
  readonly perRun?: ReadonlyArray<SampledRun>;
}
