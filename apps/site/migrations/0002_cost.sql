-- What a merged PR's CI costs at list prices, and the runners its jobs ran on, from the scorer's
-- `efficiency`: a report from a scorer before it wrote them has none. ci-doctor-db's
-- `loop/schema.sql` has the same columns: change both together.

ALTER TABLE reports ADD COLUMN usd_per_merged_pr REAL;                 -- US dollars; NULL where no runner had a list price
ALTER TABLE reports ADD COLUMN priced_share REAL;                      -- share of job minutes on a runner with a list price
ALTER TABLE reports ADD COLUMN prices_date TEXT;                       -- YYYY-MM-DD the list prices were read
ALTER TABLE reports ADD COLUMN runners TEXT NOT NULL DEFAULT '[]';     -- efficiency.runners, as JSON: each provider's label, jobs, shares, queue and setup
