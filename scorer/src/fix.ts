// A fix as the scorer ranks one, and which way it moves the two numbers CI has.

/**
 * Which way a fix moves a number: the wait from a push to its last check, or the bill, which is every job's
 * minutes. The two part ways: shards shorten the wait and add each shard's setup to the bill.
 */
export type Move = 'down' | 'same' | 'up';

/** A fix before it's ranked: its words, its guide page, its weight, and which way it moves the wait and the bill. */
export interface Fix {
  text: string;
  page: string;
  weight: number;
  wait: Move;
  bill: Move;
}
