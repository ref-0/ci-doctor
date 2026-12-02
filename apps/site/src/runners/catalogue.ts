/**
 * The runner providers ci-doctor knows, as the scorer holds them, their one definition: each
 * provider's labels, sizes and list prices (`providers.ts`), those prices as a table's lines
 * (`provider-prices.ts`), what it offers beside a price (`provider-features.ts`), and the function
 * that reads a job's labels (`runners.ts`). The site shows what the scorer prices with, so the two
 * can't disagree. The only file here that imports the scorer.
 */
export {
  type Fact,
  FEATURE_MEANINGS,
  type FeatureKey,
  FEATURES,
  FEATURES_READ,
  type Features,
  type Stated,
} from '../../../../scorer/src/provider-features.ts';

export {
  COMPARED_VCPUS,
  GITHUB as GITHUB_RUNNERS,
  githubLines,
  githubUsdAt4,
  type PriceLine,
  priceLines,
  type System,
  SYSTEMS,
  usdAt4,
} from '../../../../scorer/src/provider-prices.ts';

export { type Provider, PROVIDERS } from '../../../../scorer/src/providers.ts';

export { costOf, priceOf, providerOf } from '../../../../scorer/src/runners.ts';
