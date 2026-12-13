-- Independent set-based release-gate classification for the fictional register.
WITH evaluated AS (
  SELECT CASE
    WHEN opened > :as_of THEN 'Not filed yet'
    WHEN effective < opened THEN 'Backdated'
    WHEN effective <= prior_until THEN 'Overlap'
    WHEN authority = 0 THEN 'No authority'
    WHEN checker = maker THEN 'Same approver'
    WHEN approved NOT BETWEEN 1 AND :as_of THEN 'Awaiting approval'
    WHEN approved < opened THEN 'Approval predates filing'
    WHEN approved > effective THEN 'Approval after effective day'
    WHEN verified = 0 AND (:mode = 'strict' OR tier = 'Omnibus') THEN 'Evidence required'
    WHEN effective > :as_of THEN 'Scheduled'
    ELSE 'Release eligible'
  END AS outcome
  FROM requests
)
SELECT outcome, COUNT(*) FROM evaluated GROUP BY outcome;
