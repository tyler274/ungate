-- Migration 0020: GPT-6.3 Astra, the Codex catalog default since CLI 0.177.3.
-- Needs a Codex client identity of 0.177.0 or newer. Skipped when that provider,
-- upstream model, and reasoning budget already exist, including a row added from the dashboard.
WITH astra_candidates(id, label, upstream_model, reasoning_budget, service_tier, sort_offset) AS (
	VALUES
		('ungate-astra-6.3-low', 'GPT-6.3 Astra Low', 'gpt-6.3-astra', 'low', 'default', 1),
		('ungate-astra-6.3-medium', 'GPT-6.3 Astra Medium', 'gpt-6.3-astra', 'medium', 'default', 2),
		('ungate-astra-6.3-high', 'GPT-6.3 Astra High', 'gpt-6.3-astra', 'high', 'default', 3),
		('ungate-astra-6.3-xhigh', 'GPT-6.3 Astra XHigh', 'gpt-6.3-astra', 'xhigh', 'default', 4),
		('ungate-astra-6.3-max', 'GPT-6.3 Astra Max', 'gpt-6.3-astra', 'max', 'default', 5),
		('ungate-astra-6.3-fast-medium', 'GPT-6.3 Astra Fast Medium', 'gpt-6.3-astra', 'medium', 'priority', 6)
),
astra_base(value) AS (
	SELECT COALESCE(MAX(sort_order), -1) FROM model_mappings
)
INSERT OR IGNORE INTO model_mappings (id, label, provider, upstream_model, sort_order, reasoning_budget, service_tier)
SELECT
	candidate.id,
	candidate.label,
	'openai',
	candidate.upstream_model,
	(SELECT value FROM astra_base) + candidate.sort_offset,
	candidate.reasoning_budget,
	candidate.service_tier
FROM astra_candidates AS candidate
WHERE NOT EXISTS (
	SELECT 1
	FROM model_mappings AS existing
	WHERE existing.provider = 'openai'
		AND existing.upstream_model = candidate.upstream_model
		AND existing.reasoning_budget = candidate.reasoning_budget
		AND (
			existing.service_tier = candidate.service_tier
			OR (existing.service_tier IS NULL AND candidate.service_tier = 'default')
		)
);
