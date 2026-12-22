import type { InferEnv, UnwrapConfig } from 'cf/config';

import type config from '../cloudflare.config';

/**
 * `Cloudflare.Env`, as `env.d.ts` writes it, held to `ConfigEnv`, the bindings `cf` infers from
 * `cloudflare.config.ts`. The type check fails here, by the key's name, when the two disagree.
 */

type ConfigEnv = InferEnv<UnwrapConfig<UnwrapConfig<typeof config>['worker']>>;

/** Whether two types are the same, not just each assignable to the other. */
type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** Compiles only when `K` is `never`; otherwise its error names each key in `K`. */
type None<K extends never> = K;

/** A binding or var the config declares that `env.d.ts` types apart from it. */
type Drifted = {
  [K in keyof ConfigEnv]: Same<Required<Cloudflare.Env>[K], ConfigEnv[K]> extends true ? never : K;
}[keyof ConfigEnv];

/** A key `env.d.ts` adds that the config never sets. */
type Unread = Exclude<keyof Cloudflare.Env, keyof ConfigEnv>;

export type EnvMatchesConfig = [None<Drifted>, None<Unread>];
