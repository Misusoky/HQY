-- Reprice completed requests lacking upstream usage using the current estimate.
WITH entries AS MATERIALIZED (
  SELECT r.call_id, j.key AS seq, j.value AS attempt,
    CAST(json_extract(j.value,'$.hold') AS INTEGER) AS old_hold,
    CASE WHEN json_extract(j.value,'$.costBasis') IS NULL
      AND json_extract(j.value,'$.input') IS NULL
      AND json_extract(j.value,'$.output') IS NULL
      AND json_extract(j.value,'$.model') IN ('claude-haiku-5-5','claude-haiku-4-5','deepseek-flash')
      AND NOT EXISTS (
        SELECT 1 FROM trial_pool_invoice_reconciliation i
        WHERE i.provider=CASE WHEN json_extract(j.value,'$.model')='deepseek-flash' THEN 'DeepSeek' ELSE 'DDTokens' END
        AND r.created_at>=i.day_start_ms AND r.created_at<i.day_start_ms+86400000
      )
      THEN CASE WHEN json_extract(j.value,'$.outcome')='not_admitted' THEN 0 ELSE
        MIN(CAST(json_extract(j.value,'$.hold') AS INTEGER),
          MAX(CASE WHEN json_extract(j.value,'$.model')='deepseek-flash' THEN 4200 ELSE 3000 END,
            CAST((CAST(json_extract(j.value,'$.hold') AS INTEGER)*3+99)/100 AS INTEGER)))
      END ELSE CAST(json_extract(j.value,'$.hold') AS INTEGER) END AS new_hold
  FROM trial_ink_receipts r, json_each(r.attempts) j
  WHERE r.created_at < unixepoch('now','-10 minutes')*1000
), changes AS MATERIALIZED (
  SELECT call_id,SUM(old_hold-new_hold) AS delta,
    json_group_array(json(CASE WHEN new_hold<old_hold THEN json_set(attempt,'$.hold',new_hold,'$.costBasis',
      CASE WHEN json_extract(attempt,'$.outcome')='not_admitted' THEN 'not_admitted' ELSE 'usage_missing_estimate' END)
      ELSE attempt END) ORDER BY seq) AS attempts
  FROM entries GROUP BY call_id HAVING SUM(old_hold-new_hold)>0
)
UPDATE trial_ink_receipts AS r SET hold=r.hold-c.delta,attempts=c.attempts
FROM changes c WHERE r.call_id=c.call_id AND r.hold>=c.delta;
