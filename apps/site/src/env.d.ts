// Worker "ci-doctor-site"'s bindings, as `cloudflare.config.ts` declares them, read through
// `cloudflare:workers`.
declare namespace Cloudflare {
  interface Env {
    /** Worker "ci-doctor-guide": ci-doctor's built files, of which the site serves its `llms` files. */
    readonly GUIDE: Fetcher;
    /** D1 "ci-doctor-site": a summary row per stored report, each repo's latest, and its checks. */
    readonly DB: D1Database;
    /** R2 "ci-doctor-site": each stored report's JSON, at the key its row's `path` names. */
    readonly REPORTS: R2Bucket;
  }
}
