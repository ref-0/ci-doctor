<!--
What: running test files in one worker without reloading the module graph for each (Vitest's
`isolate: false`): what it saves, what must hold first, and the faults it brings.
Where: read by an agent whose files' time is mostly import and collection, before it turns isolation off,
or with a failure that appeared after someone did.
Configure: nothing; your repo's isolated-file list goes in `.agents/repo/speed-up-tests.md`.
Reference implementation from a production monorepo; adapt to your repo.
-->

# Sharing the module graph between test files

Part of the [`speed-up-tests`](../SKILL.md) skill. Read it before you turn off per-file isolation, such as Vitest's `isolate: false`, or when a failure appeared after someone did. With isolation off, a worker loads each module once and every file it runs shares that copy, with its module-level state, its patched globals and its timers. This is not a runtime shared between files, which [what not to build](fixes.md#what-not-to-build) rules out: each file still starts its own server, database and processes. The cases are from a second source repo, in November 2026.

## Before you turn it off

- **Measure import and collection's share first.** It pays where files are many and small. One local task fell from 12.3 s to 7.2 s, and a CI task from 58.6 s to 48.2 s. Removing three stale entries from the isolated list later saved under 0.3 s each.
- **Keep an isolated list, and let a check own it.** A file that mocks a module, patches a global at load or relies on a module-level singleton stays isolated: 76 of 850 files did. Find them from the syntax tree, not a text search, and fail the check on a hazard that isn't listed and on a listed file with none.
- **Prove it by order:** the whole project passes shuffled, and each file passes alone and under a name filter. Ten passes of 54 tasks, half of them shuffled, failed once in 540, on database state two files shared.
- **Fix ownership, then shrink the list.** A handle, a counter, a token or a clock that two files reach gets one owner and a close, and its file leaves the isolated list afterwards.

## Faults it brings

- **A timed-out test keeps running, and its ending lands in the next file.** The runner moves on at the timeout, but the test's promise is still pending. When its `finally` runs, a `mockRestore()`, `restoreAllMocks()`, `useRealTimers()` or `unstubAllGlobals()` there undoes the next file's patches, and that file fails for no reason of its own. Restore shared patches in `afterEach` or `onTestFinished`, which run at the timeout, and never at a test's end after an `await`. A test that needs the original back midway checks its abort signal first. In the source repo this reached dozens of files, and then a syntax-tree check for a shared restore after a suspension; the check misses restores behind helpers and aliases.
- **A hook registered at module level runs once, not once a file,** because the module loads once. Put per-file cleanup in a setup file, which the runner runs again for each file, and check for leftovers in a `beforeAll`, which runs after the previous file's `afterAll` hooks.
- **Whatever a file leaves reaches the next:** drawn roots, storage, toasts, timers, open handles. Unmount, clear and close in the per-file cleanup, and fail a file that leaves any.
- **Register cleanup before you allocate.** `afterAll` never runs when collection fails, so register the removal first, and create nothing at collection time. Check it with a child run: a passing and a failing test both leave the temp folder empty.

## Judge it in CI

A file split into four, each isolated, fell locally from 18.1 s to 8.3 s and rose in CI from 63.5 s to 78.9 s, from the imports and first-test warm-up each new file repeated; it was put back together at 60.4 s. Compare the task's time in CI, as [measuring](measuring.md#comparing-before-and-after) says.
