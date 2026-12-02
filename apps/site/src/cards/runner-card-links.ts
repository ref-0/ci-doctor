import { MIN_COMPARED, runners } from '../runners/runners';
import { origin } from '../site';

/** A page's card: its address, absolute, and what it shows, for a reader who can't see it. */
export interface Card {
  readonly url: string;
  readonly alt: string;
}

/** The Runners page's card, or the card of the providers picked there to set side by side. */
export const runnersCard = (picked: ReadonlyArray<string> = []): Card => {
  if (picked.length < MIN_COMPARED)
    return {
      url: `${origin}/runners.png`,
      alt: `ci-doctor by ref0: “Runners for GitHub Actions” over the marks of ${runners.length} runner providers.`,
    };

  const names = runners.flatMap(({ id, name }) => (picked.includes(id) ? [name] : []));

  return {
    url: `${origin}/runners.png?with=${picked.join(',')}`,
    alt: `ci-doctor by ref0: ${names.join(', ')} side by side, each with what 4 vCPUs of Linux cost a minute and how long its runner took a build.`,
  };
};

/** One provider's card. */
export const runnerCard = (id: string, name: string): Card => ({
  url: `${origin}/runners/${id}.png`,
  alt: `ci-doctor by ref0: ${name}, with what 4 vCPUs of Linux cost a minute on its runners and what it has beside the machine.`,
});
