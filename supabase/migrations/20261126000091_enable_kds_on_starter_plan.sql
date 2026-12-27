-- Enable Real-time Kitchen Display (KDS) on Starter subscription plan
UPDATE public.subscription_plans
SET
  features = COALESCE(features, '{}'::jsonb) || '{"kds": true}'::jsonb,
  updated_at = NOW()
WHERE name = 'starter';
