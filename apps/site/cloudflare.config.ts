// Worker "ci-doctor-site": ci-doctor's site, server-rendered by TanStack Start. `/llms.txt` and
// `/llms-full.txt` come from Worker "ci-doctor-guide" by service binding; every other path is
// this app's, the guides and skills read on GitHub. Workers Builds deploys it on each merge to main. Always ref0's
// account, never the login's default.
//
// D1 "ci-doctor-site" holds a summary row per stored report, and R2 bucket "ci-doctor-site" each
// report's JSON. Workers Builds doesn't migrate D1: before a change that reads a new file in
// `migrations/` merges, apply it with `cf d1 migrations apply <DB's id> --dir migrations`.
//
// ci-doctor.ref0.dev is its Custom Domain, and it has no workers.dev URL.
import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  accountId: '02fe72f0303c484b256a69ec2de97a77',
  worker: {
    name: 'ci-doctor-site',
    entrypoint: 'src/server.ts',
    compatibilityDate: '2026-10-01',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    domains: ['ci-doctor.ref0.dev'],
    previewUrls: true,
    env: {
      GUIDE: bindings.worker({ worker: 'ci-doctor-guide' }),
      DB: bindings.d1({ name: 'ci-doctor-site', id: '70eadd91-cd48-4f56-a3ca-0f8991197247' }),
      REPORTS: bindings.r2({ name: 'ci-doctor-site' }),
    },
    observability: { enabled: true },
  },
});
