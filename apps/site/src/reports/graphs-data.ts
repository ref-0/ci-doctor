/**
 * A flag's numbers, by name: those of every kind the scorer raises. Each kind sets its own few, so
 * every one is optional.
 */
export interface FlagNumbers {
  readonly packages?: number;
  readonly packagesOf?: number;
  readonly reexports?: number;
  readonly importerPackages?: number;
  readonly importerPackagesAtMost?: number;
  readonly overload?: number;
  readonly dependents?: number;
  readonly stars?: number;
  readonly tasks?: number;
  readonly files?: number;
  readonly filesOf?: number;
  readonly share?: number;
  readonly heldJobs?: number;
  readonly jobs?: number;
  readonly heldJobMin?: number;
  readonly runs?: number;
  readonly runsOf?: number;
  readonly setupMin?: number;
  readonly pathMin?: number;
}

/** What a flag is raised at, where the scorer names a line: the same names as its numbers. */
export interface FlagThreshold {
  readonly reexports?: number;
  readonly importerPackages?: number;
  readonly tasks?: number;
  readonly share?: number;
  readonly setupMin?: number;
  readonly shareOfPath?: number;
  readonly lateMin?: number;
}

/**
 * One flagged issue in a graph: its kind, such as `overloaded-entry` or `top-blocker`, what it's
 * about (a package, an entry, a task, a job, or a chain or cycle of them joined by → or ↔), and its
 * numbers.
 */
export interface GraphFlag {
  readonly kind: string;
  readonly subject: string;
  readonly numbers?: FlagNumbers;
  readonly threshold?: FlagThreshold | null;
  readonly detail?: string;
}

/** What every graph but layers has: its flags, each kind's count, and what couldn't be read. */
interface FlaggedGraph {
  readonly flags?: ReadonlyArray<GraphFlag>;
  /** How many of each kind, which can be more than `flags` lists, as the scorer caps them. */
  readonly flagCounts?: Readonly<Partial<Record<string, number>>>;
  /** Why some of the graph couldn't be read, one reason a line. */
  readonly unknown?: ReadonlyArray<string>;
}

/** A workspace package, by its manifest's name or, without one, its manifest's path. */
export interface PackageNode {
  readonly id: string;
  readonly dir?: string;
  readonly ecosystem?: string;
  readonly dependencies?: number;
  readonly dependents?: number;
  /** The longest chain of the workspace's packages under it: 0 for one that depends on none. */
  readonly depth?: number;
}

/** A dependency between two workspace packages, from the one that depends to the one it needs. */
export interface PackageEdge {
  readonly from: string;
  readonly to: string;
  readonly ecosystem?: string;
}

/** 1 Packages: the workspace's packages and what they depend on, from every manifest. */
export interface PackagesGraph extends FlaggedGraph {
  readonly count?: { readonly nodes?: number | null; readonly edges?: number | null };
  readonly nodes?: ReadonlyArray<PackageNode>;
  readonly edges?: ReadonlyArray<PackageEdge>;
  readonly depth?: number | null;
  /** The longest chain of dependencies, from the package that depends to the last it needs. */
  readonly chain?: ReadonlyArray<string>;
  readonly topFanIn?: ReadonlyArray<{ readonly name: string; readonly dependents: number }> | null;
}

/** Which packages import an entry: exactly, or the least seen in the files read and the most. */
export interface ImportedBy {
  readonly packages?: number | null;
  readonly atLeast?: number;
  readonly atMost?: number;
  readonly files?: number | null;
}

/** An entry of a package's `exports` map, `<package>#<key>`, and what's behind it. */
export interface ExportNode {
  readonly id: string;
  readonly pkg?: string;
  readonly key?: string;
  readonly root?: boolean;
  readonly importedBy?: ImportedBy;
  readonly dependents?: number | null;
  readonly file?: string | null;
  readonly reexports?: number | null;
  readonly reexportsAtLeast?: number;
  readonly stars?: number | null;
  readonly barrel?: boolean | null;
  /** Re-exported modules × importing packages: how far one edit behind it reaches. */
  readonly overload?: number | null;
  readonly overloadAtLeast?: number;
  readonly overloadAtMost?: number;
  readonly unknown?: string;
}

/** 2 Export paths: each npm package's entries, what they re-export and who imports them. */
export interface ExportsGraph extends FlaggedGraph {
  readonly count?: {
    readonly nodes?: number;
    readonly edges?: number | null;
    readonly packages?: number;
    readonly packagesWithEntries?: number;
    readonly filesRead?: number;
  };
  readonly nodes?: ReadonlyArray<ExportNode>;
  readonly rootBarrels?: number;
  readonly withStars?: number;
}

/** 3 Layers: never read from outside; the note says how to get them. */
export interface LayersGraph {
  readonly nodes?: null;
  readonly edges?: null;
  readonly flags?: ReadonlyArray<GraphFlag>;
  readonly note?: string;
}

/** A workspace task, `<package>#<name>`, and what keys its cache. */
export interface TaskNode {
  readonly id: string;
  readonly pkg?: string;
  readonly name?: string;
  readonly runner?: string;
  readonly cached?: boolean;
  readonly inputs?: {
    readonly mode?: string;
    readonly globs?: ReadonlyArray<string>;
    readonly files?: number | null;
  };
  readonly depth?: number;
}

/** A task that runs another first, or calls it. */
export interface TaskEdge {
  readonly from: string;
  readonly to: string;
  readonly how?: string;
}

/** 4 Workspace tasks: package scripts and the task runners' config. */
export interface TasksGraph extends FlaggedGraph {
  readonly count?: {
    readonly nodes?: number;
    readonly edges?: number;
    readonly cached?: number;
    readonly trackedFiles?: number | null;
  };
  readonly nodes?: ReadonlyArray<TaskNode>;
  readonly edges?: ReadonlyArray<TaskEdge>;
  readonly depth?: number;
  readonly chain?: ReadonlyArray<string>;
  readonly runners?: ReadonlyArray<string>;
}

/** A job of the run the graph was drawn from, by its name, and its minutes in that run. */
export interface JobNode {
  readonly id: string;
  /** The keys of the jobs it needs, as the workflow names them, not their names. */
  readonly needs?: ReadonlyArray<string>;
  readonly onPath?: boolean;
  readonly blockedMin?: number;
  readonly queueMin?: number;
  readonly workMin?: number;
  /** The runner label it ran on, past `self-hosted`. */
  readonly runner?: string | null;
  /** That runner's vCPUs, where its label or GitHub's documented sizes say. */
  readonly vcpus?: number | null;
}

/** 5 CI jobs: the job graph of the PR runs, and the chain of jobs that sets the wait. */
export interface JobsGraph extends Omit<FlaggedGraph, 'flagCounts'> {
  readonly count?: {
    readonly nodes?: number;
    readonly edges?: number;
    readonly runs?: number;
    readonly runsOf?: number;
  };
  readonly nodes?: ReadonlyArray<JobNode>;
  readonly chain?: ReadonlyArray<string>;
  readonly pathMinP50?: number | null;
}

/** The lines the scorer flags at, from its dataset. */
export interface GraphThresholds {
  readonly overloadModules?: number;
  readonly overloadPackages?: number;
  readonly wideInputs?: number;
  readonly deepChain?: number;
}

/** The five graphs the scorer drew from the repo's manifests, task config and job graph. */
export interface Graphs {
  readonly schema?: number;
  readonly packages?: PackagesGraph | null;
  readonly exports?: ExportsGraph | null;
  readonly layers?: LayersGraph | null;
  readonly tasks?: TasksGraph | null;
  readonly jobs?: JobsGraph | null;
  readonly thresholds?: GraphThresholds;
  /** The files the graphs read besides the manifests. */
  readonly read?: { readonly files?: number; readonly calls?: number | null };
  readonly unknown?: ReadonlyArray<string>;
}
