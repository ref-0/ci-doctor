import { query } from './findings-store';
import { readTileStatsWith } from './tile-stats';

/** The findings page's tiles, read from D1 now. */
export const readTileStats = async () => await readTileStatsWith(query);
