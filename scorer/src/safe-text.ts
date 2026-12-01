// What no string in a report may hold. The scorer keeps such a string out of a report it writes, and the smoke check
// refuses a submitted report that holds one: both read these, so the two can't part ways.

/** A link. The only ones a report holds are its fixes' and notes' guides. */
export const LINK = /:\/\/|\bwww\./i;

// Control characters (newline and tab too), bidi overrides and isolates, the report block's closing tag and a code fence:
// each could change what a page or an agent's prompt shows around the text.
export const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]|<\/ci-report|```/i;
