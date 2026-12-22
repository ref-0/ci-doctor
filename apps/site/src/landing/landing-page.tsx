import { Link } from '@ref0/ui';

import { ExperimentalBadge } from '../experimental-badge';
import { guidesHref, repo } from '../site';
import { SitePage } from '../site-page';
import { AgentPrompt } from './agent-prompt';
import { WatchFix } from './checks-card';
import { RunnersGlance } from './runners-glance';
import { ScoreBlock } from './score-command';
import { ScoreCards } from './score-cards';
import { SkillGrid } from './skill-grid';
import { BrowseSkills, SkillWorkshop, skillsId } from './skill-workshop';
import { skills } from './skills';

/** Where to read more: the guides and the install methods as GitHub renders them, and the guides for agents. */
const more = [
  { href: guidesHref, words: 'Read the guides' },
  { href: `${repo}#installation`, words: 'Other ways to install' },
  { href: '/llms.txt', words: 'llms.txt for agents' },
] as const;

interface LandingPageProps {
  readonly play?: boolean | undefined;
}

/**
 * ci-doctor.ref0.dev's home, led by its skills: the time and money CI costs, "See it in action",
 * which plays ci-doctor fixing a slow run, open on load with `play`, and "Browse skills", which
 * takes the visitor to the skills' shelf. From 768 px two robots and a camera drone keep the books.
 * Below that the hero is its words and buttons alone, and Browse skills goes to
 * the skills' grid. Then the Quickstart prompt that installs them, picked by agent, every skill as
 * a card in a grid, on every screen, and a short pitch for scores, marked experimental: what one
 * is, a link to the Scores page, an example repo's score before and after the skills, and the
 * command that scores a repo on the visitor's machine; then the Runners pages at a glance, leading
 * to them. What CI costs the stored reports' repos is on Findings. The
 * full workshop mode treats the hero's headline, subtitle and buttons, marked `data-ledge` and
 * `data-ledges`, as ledges things thrown up over the page land on, reads the headline, marked
 * `data-scan`, with its scanner drone, and now and then sends a robot down to sit on the
 * Quickstart prompt, marked `data-sill`. The headline, the subtitle and the buttons stand in front of
 * the workshop's canvas, so the burning money's smoke climbs behind them.
 */
export function LandingPage({ play }: LandingPageProps) {
  return (
    <SitePage width="wide">
      <div className="landing flex flex-col gap-20 pt-12 sm:gap-32 sm:pt-20 md:pt-[clamp(1.5rem,16svh_-_6rem,5rem)]">
        <section className="flex flex-col items-center gap-4 text-center">
          <h1 data-ledge data-scan className="landing-title relative z-[1]">
            Burning time and money on CI?
          </h1>
          <p
            data-ledge
            className="t-body-l relative z-[1] max-w-[36rem] text-muted-foreground [text-wrap:pretty]"
          >
            Skills that teach your coding agents to make CI fast, reliable and efficient, and keep
            it that way.
          </p>
          <div data-ledges className="relative z-[1] flex flex-wrap justify-center gap-3 pt-2">
            <WatchFix open={play} />
            <BrowseSkills />
          </div>
          <div className="w-full max-md:hidden md:-mt-2">
            <SkillWorkshop skills={skills} />
          </div>
        </section>

        <section aria-labelledby="agent" className="flex flex-col gap-3">
          <h2 id="agent" className="text-h2">
            Quickstart
          </h2>
          <p className="text-body-s text-muted-foreground">
            Your agent installs the skills, measures your CI and writes a plan. Until you approve
            it, it only reads.
          </p>
          <div data-sill>
            <AgentPrompt />
          </div>
        </section>

        <section aria-labelledby={skillsId} className="flex scroll-mt-8 flex-col gap-3">
          <h2 id={skillsId} className="text-h2">
            Skills
          </h2>
          <p className="text-body-s text-muted-foreground">
            {skills.length} skills that speed up CI and cut its bill, from slow tests and missed
            caches to flaky tests and runner spend.
          </p>
          <div className="pt-2">
            <SkillGrid skills={skills} />
          </div>
        </section>

        <section aria-labelledby="scores" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="scores" className="text-h2">
              Score your CI
            </h2>
            <ExperimentalBadge />
          </div>
          <p className="text-body-s text-muted-foreground">
            Get a CI score out of 100 against similar-sized repos. Run this in your repo, or look up
            a public repo. <Link href="/scores">View Scores</Link>
          </p>
          <div className="pt-6">
            <ScoreCards />
          </div>
          <div className="flex flex-col gap-2 pt-6">
            <ScoreBlock />
            <p className="text-caption text-muted-foreground">
              Requires Node 24+ and a signed-in GitHub CLI. Add{' '}
              <code className="font-mono whitespace-nowrap text-foreground">--submit</code> to list
              a public repo on Scores.
            </p>
          </div>
        </section>

        <section aria-labelledby="runners" className="flex flex-col gap-3">
          <h2 id="runners" className="text-h2">
            Runners
          </h2>
          <p className="text-body-s text-muted-foreground">
            Per-minute prices, features and benchmarks for GitHub Actions runner providers.{' '}
            <Link href="/runners">Compare runners</Link>
          </p>
          <div className="pt-2">
            <RunnersGlance />
          </div>
        </section>

        <nav aria-label="More about ci-doctor">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-body-s">
            {more.map(({ href, words }) => (
              <li key={href}>
                <Link href={href}>{words}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </SitePage>
  );
}
