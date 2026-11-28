<!--
What: how to write, speed up and repair a test that bounds memory: where to sample, what the
baseline is, when to force a collection, and what a byte ceiling can't see.
Where: read by an agent with a slow or flaky test that reads the heap, forces GC or asserts a byte bound.
Configure: nothing; your repo's memory helpers go in `.agents/repo/speed-up-tests.md`.
Reference implementation from a production monorepo; adapt to your repo.
-->

# A test that bounds memory

Part of the [`speed-up-tests`](../SKILL.md) skill. Read it when a slow or flaky test reads the heap, forces a collection or asserts a byte bound. A memory test fails in two ways a timing test doesn't: it passes while missing the peak it claims to bound, and its own measuring is the slow part. The cases are from a second source repo, a Git server tested in V8, in November 2026; the numbers are that repo's.

## Sample where the phase must be

- **Sample at a point the measured phase can't skip,** such as each read from the store or every Nth chunk the code handles, not on a timer. A 50 ms timer missed a 16 MB phase in two of three runs; a sample at each bucket read saw it in three of three.
- **Show the sampler sees the peak.** Mutate the code to hold what it should release, and see the bound fail. A passing bound can mean a missed peak, an inflated baseline or an earlier guard that refused first.
- **Two sizes prove growth only when the same phase sets both peaks.** Measure at N and 4N, and check which phase held the peak in each: another phase's fixed cost can mask the one that grows.

## The baseline

- **Settle before you read it:** force a collection and wait out deferred frees, or the first sample pays for setup's garbage.
- **Memory that setup owns can be freed during the operation,** which lowers the floor under the peak and hides growth. Build every input before the first reading, and take the floor as the lowest reading before each sample, not one reading at the start. Settling alone was tried first and failed again in CI.
- **Test the floor itself:** allocate a dead buffer of known size before the operation and see how far the floor moves. One candidate rule moved by the buffer's whole 4 MB; the rule kept moved by 0.3 MB.
- **Keep the tolerance per object when you measure several.** Holding eight lists and dividing the heap's jitter by eight kept a 64 KB allowance per list that one list's reading couldn't resolve.

## The cost of a forced collection

- **Profile the sampler before the code.** In one file 66 forced collections were 487 ms of a 787 ms test; sampling an eighth as often left 10, with the same bound and the same failing mutation.
- **Collect only when a cheap reading says it matters.** Read the allocator's raw counters at every sample, and force a full collection only near the ceiling or on a new rise, keeping a periodic one. One CI task fell from 27.7 s to 9.9 s, with 445 collections down to about 115.
- **A cheap reading can undershoot between collections,** so every sample near the ceiling still collects. A short spike can fail a watermark rule that periodic sampling passes: decide which the bound means, and say it.

## What a byte ceiling can't see

- **Pair the ceiling with a count of the operation that must not happen,** such as whole-index reads at zero. A regression that reads what it shouldn't can stay under a generous ceiling.
- **Count exact bytes where the runtime gives them.** Buffers outside the JS heap have exact sizes; assert them exactly and leave the tolerance to the heap.
- **To prove an object was freed, hold a `WeakRef` and yield a timer turn before each collection.** Reading the reference keeps its target alive for the rest of that turn, so a loop that reads and collects in one turn never sees it go. Bound the tries, and check the test still fails when the object is really retained.
- **Force a collection to reproduce a bug of lifetime,** such as a cancellation lost when the object carrying it was collected: the failing case fails every time with the collection and passes without it.

## Where they run

- **Run memory files one at a time,** away from ordinary tests, and move a case that reads no memory out of that lane: one case that read the heap had kept all 85 of its file's tests there.
- **A runner must be able to meet the test's own precondition.** A benchmark that waited for 8 GiB free on a runner with under 7 GiB idle waited an hour and failed; gate on memory available now, load and swap-out in progress, not on swap pages left from earlier work.
- **Real work stays.** A case that is mostly product CPU at the size it bounds gets a timeout sized from its measured time under load, not a smaller fixture that no longer crosses the bound.
