-- Migration 005: Super Admin Independent Job Posting Support
-- Adds optional company branding, flexible application methods, draft status,
-- nullable expiry deadline & optional work_mode/vacancies_count, and admin-posting attribution.

ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS company_logo TEXT,
  ADD COLUMN IF NOT EXISTS company_website TEXT,
  ADD COLUMN IF NOT EXISTS application_method TEXT,
  ADD COLUMN IF NOT EXISTS application_url TEXT,
  ADD COLUMN IF NOT EXISTS is_admin_posted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS posted_by_admin_id TEXT,
  ADD COLUMN IF NOT EXISTS posted_by_admin_username TEXT;

-- Allow vacancies published without a deadline or vacancy count to remain blank honestly
ALTER TABLE public.jobs
  ALTER COLUMN expires_at DROP NOT NULL,
  ALTER COLUMN expires_at DROP DEFAULT,
  ALTER COLUMN vacancies_count DROP NOT NULL,
  ALTER COLUMN vacancies_count DROP DEFAULT;

-- Expand status CHECK constraint to allow 'draft' alongside existing statuses
DO $$
DECLARE
  constraint_name text;
BEGIN
  FOR constraint_name IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'jobs'
      AND con.contype = 'c'
      AND (pg_get_constraintdef(con.oid) ILIKE '%status%' OR pg_get_constraintdef(con.oid) ILIKE '%work_mode%')
  LOOP
    EXECUTE format('ALTER TABLE public.jobs DROP CONSTRAINT IF EXISTS %I', constraint_name);
  END LOOP;
END $$;

ALTER TABLE public.jobs
  ADD CONSTRAINT jobs_status_check
  CHECK (status IN ('active', 'pending', 'draft', 'expired', 'rejected', 'hidden', 'closed'));

ALTER TABLE public.jobs
  ADD CONSTRAINT jobs_work_mode_check
  CHECK (work_mode IN ('on-site', 'hybrid', 'remote', ''));

-- Validate optional application_method values when provided
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'jobs_application_method_check'
  ) THEN
    ALTER TABLE public.jobs
      ADD CONSTRAINT jobs_application_method_check
      CHECK (
        application_method IS NULL
        OR application_method = ''
        OR application_method IN ('gulfaro', 'external_url', 'email', 'whatsapp')
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_jobs_is_admin_posted ON public.jobs (is_admin_posted);
CREATE INDEX IF NOT EXISTS idx_jobs_status_admin ON public.jobs (status, is_admin_posted);
