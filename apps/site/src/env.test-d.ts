/**
 * `Cloudflare.Env`, as `env.d.ts` writes it, held to `WranglerEnv`, what `wrangler types` reads
 * from `wrangler.jsonc`, in `wrangler-env.gen.d.ts`. `pnpm types:env --check` fails when that
 * file is older than the config, and the type check fails here, by the key's name, when the two
 * disagree. After changing the config, run `pnpm types:env`.
 */

/** Whether two types are the same, not just each assignable to the other. */
type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** Compiles only when `K` is `never`; otherwise its error names each key in `K`. */
type None<K extends never> = K;

/** A binding or var Wrangler reads that `env.d.ts` types apart from it. */
type Drifted = {
  [K in keyof WranglerEnv]: Same<Required<Cloudflare.Env>[K], WranglerEnv[K]> extends true
    ? never
    : K;
}[keyof WranglerEnv];

/** A key `env.d.ts` adds that Wrangler never sets. */
type Unread = Exclude<keyof Cloudflare.Env, keyof WranglerEnv>;

export type EnvMatchesWrangler = [None<Drifted>, None<Unread>];
