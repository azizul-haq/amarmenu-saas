-- Enable Order Activity History on Starter plan and update Enterprise description
UPDATE public.subscription_plans
SET
  features = COALESCE(features, '{}'::jsonb) || '{"activity_history": true}'::jsonb,
  updated_at = NOW()
WHERE name = 'starter';

UPDATE public.subscription_plans
SET
  description = 'High-volume restaurants, food courts, and full audit compliance.',
  updated_at = NOW()
WHERE name = 'enterprise';
