import { query } from '../findings/findings-store';
import { type HowItWorksRead, measuredOf } from './how-it-works';

/** `/scores/how-it-works`, the page's path. */
export const isHowItWorksPath = (pathname: string) => pathname === '/scores/how-it-works';

/** How the stored reports were measured, read from D1 now. */
export const readHowItWorks = async (): Promise<HowItWorksRead> => ({
  measured: await measuredOf(query),
});
