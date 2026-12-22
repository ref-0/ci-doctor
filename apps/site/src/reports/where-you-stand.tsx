import { countOf } from '@ref0/ui/lib';

import { toneOf } from './peer-tone';
import type { Peers, Standing, StoredReport } from './report';
import { minutesWords, standingWords } from './report-words';
import { binOf, waitBins } from './wait-bins';

/** Fewer repos of a size than this, and a chart of them says too little to draw. */
const FEWEST = 5;

/** The tallest bar's height, in px. */
const TALLEST = 112;

/** The sentence a chart's title is, with its first letter capital. */
const capital = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}`;

interface WhereYouStandProps {
  readonly report: StoredReport;
  readonly standing: Standing;
  readonly peers: Peers;
}

/**
 * Where you stand: its title says how this repo's PR wait p50 ranks among the scored repos of its
 * size, then those repos as a histogram of their waits, slowest on the left and fastest on the
 * right, each bar counted, the
 * bar this repo falls in drawn in its score's colour and marked "you". A repo with no wait, or among too few of its size, draws nothing.
 */
export function WhereYouStand({ report, standing, peers }: WhereYouStandProps) {
  const { score, wait } = report;
  const stands = standingWords(standing, report.size);
  if (score === null || wait.p50 === null || stands === undefined || peers.waits.length < FEWEST)
    return null;

  const bins = waitBins(peers.waits).toReversed();
  const own = bins.length - 1 - binOf(wait.p50);
  const most = Math.max(...bins.map(({ count }) => count), 1);
  const repos = countOf(peers.waits.length, `${report.size} repo`, `${report.size} repos`);

  return (
    <section aria-labelledby="where-you-stand" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="where-you-stand" className="text-h4">
          {capital(stands)}
        </h2>
        <p className="text-body-s text-muted-foreground">
          Median PR wait (minutes) across {repos}. This repo: {minutesWords(wait.p50)}.
        </p>
      </div>
      <figure className="flex flex-col gap-2">
        <table className="sr-only">
          <caption>PR wait p50 across {repos} (minutes)</caption>
          <tbody>
            {bins.map((bin, index) => (
              <tr key={bin.label}>
                <th scope="row">{bin.label} minutes</th>
                <td>
                  {countOf(bin.count, 'repo', 'repos')}
                  {index === own ? `, with ${report.repo}` : ''}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div aria-hidden className="flex items-end gap-1.5 sm:gap-2" style={toneOf(score)}>
          {bins.map((bin, index) => {
            const mine = index === own;

            return (
              <div key={bin.label} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                {mine && (
                  <span className="font-mono text-mono-s font-medium whitespace-nowrap text-(--tone)">
                    you
                  </span>
                )}
                <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
                  {bin.count}
                </span>
                <span
                  className={`w-full rounded-t-md animate-in fade-in slide-in-from-bottom-1 fill-mode-backwards duration-500 ease-(--ease-fold) motion-reduce:animate-none ${mine ? 'bg-(--tone)' : 'bg-foreground/15'}`}
                  style={{
                    height: `${Math.max(2, (bin.count / most) * TALLEST)}px`,
                    animationDelay: `${index * 40}ms`,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div aria-hidden className="flex gap-1.5 border-t border-border pt-1.5 sm:gap-2">
          {bins.map((bin, index) => (
            <span
              key={bin.label}
              className={`min-w-0 flex-1 text-center font-mono text-mono-s tabular-nums ${index === own ? 'font-medium text-foreground' : 'text-muted-foreground'}`}
            >
              {bin.label}
            </span>
          ))}
        </div>
        <div
          aria-hidden
          className="flex justify-between font-mono text-mono-s text-muted-foreground"
        >
          <span>slower</span>
          <span>faster →</span>
        </div>
      </figure>
    </section>
  );
}
