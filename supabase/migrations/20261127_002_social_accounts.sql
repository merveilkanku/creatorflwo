-- ========================================================================
-- CreatorFlow AI - Migration 002: Social Accounts, OAuth Tokens & Persistence
-- Compatible avec 20261124_001_initial_schema.sql (idempotent)
-- ========================================================================

-- 1. Table: social_accounts
CREATE TABLE IF NOT EXISTS public.social_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL,
    platform TEXT NOT NULL CHECK (platform IN ('youtube', 'tiktok', 'instagram', 'facebook', 'linkedin', 'twitter')),
    account_external_id TEXT NOT NULL,
    account_name TEXT NOT NULL,
    account_handle TEXT,
    avatar_url TEXT,
    status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'revoked', 'expired', 'error')),
    permissions TEXT[] DEFAULT '{}',
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE(workspace_id, platform, account_external_id)
);

ALTER TABLE public.social_accounts
    DROP CONSTRAINT IF EXISTS social_accounts_workspace_id_fkey;

-- 2. Table: social_tokens (harmonisation social_account_id -> account_id si 001 déjà appliquée)
CREATE TABLE IF NOT EXISTS public.social_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    account_id UUID NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
    access_token_encrypted TEXT NOT NULL,
    refresh_token_encrypted TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE(account_id)
);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'social_tokens' AND column_name = 'social_account_id'
    ) AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'social_tokens' AND column_name = 'account_id'
    ) THEN
        ALTER TABLE public.social_tokens RENAME COLUMN social_account_id TO account_id;
    END IF;
END $$;

ALTER TABLE public.social_tokens
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

-- 3. Table: content_projects
CREATE TABLE IF NOT EXISTS public.content_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    platform TEXT,
    format TEXT,
    script TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'queued', 'processing', 'ready', 'published', 'failed', 'cancelled')),
    tags TEXT[] DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.content_projects
    DROP CONSTRAINT IF EXISTS content_projects_workspace_id_fkey,
    DROP CONSTRAINT IF EXISTS content_projects_created_by_id_fkey;

ALTER TABLE public.content_projects
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS platform TEXT,
    ADD COLUMN IF NOT EXISTS format TEXT,
    ADD COLUMN IF NOT EXISTS script TEXT,
    ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'content_projects' AND column_name = 'brief'
    ) THEN
        ALTER TABLE public.content_projects ALTER COLUMN brief DROP NOT NULL;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'content_projects' AND column_name = 'created_by_id'
    ) THEN
        ALTER TABLE public.content_projects ALTER COLUMN created_by_id DROP NOT NULL;
    END IF;
END $$;

-- 4. Table: publishing_jobs
CREATE TABLE IF NOT EXISTS public.publishing_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL,
    project_id UUID REFERENCES public.content_projects(id) ON DELETE SET NULL,
    social_account_id UUID REFERENCES public.social_accounts(id) ON DELETE SET NULL,
    platform TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'published', 'failed', 'cancelled')),
    scheduled_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    error_message TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.publishing_jobs
    ADD COLUMN IF NOT EXISTS workspace_id UUID,
    ADD COLUMN IF NOT EXISTS platform TEXT,
    ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS error_message TEXT,
    ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'publishing_jobs' AND column_name = 'project_id'
    ) THEN
        ALTER TABLE public.publishing_jobs ALTER COLUMN project_id DROP NOT NULL;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'publishing_jobs' AND column_name = 'variant_id'
    ) THEN
        ALTER TABLE public.publishing_jobs ALTER COLUMN variant_id DROP NOT NULL;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'publishing_jobs' AND column_name = 'social_account_id'
    ) THEN
        ALTER TABLE public.publishing_jobs ALTER COLUMN social_account_id DROP NOT NULL;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'publishing_jobs' AND column_name = 'idempotency_key'
    ) THEN
        ALTER TABLE public.publishing_jobs ALTER COLUMN idempotency_key DROP NOT NULL;
    END IF;
END $$;

-- 5. Table: credit_wallets
CREATE TABLE IF NOT EXISTS public.credit_wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL UNIQUE,
    balance INTEGER NOT NULL DEFAULT 750,
    monthly_limit INTEGER NOT NULL DEFAULT 750,
    reset_at TIMESTAMPTZ NOT NULL DEFAULT (date_trunc('month', now()) + interval '1 month'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.credit_wallets
    DROP CONSTRAINT IF EXISTS credit_wallets_workspace_id_fkey;

-- 6. Table: brand_settings
CREATE TABLE IF NOT EXISTS public.brand_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL UNIQUE,
    studio_name TEXT,
    accent_color TEXT DEFAULT '#dc2626',
    secondary_color TEXT DEFAULT '#1f2937',
    font_family TEXT DEFAULT 'Inter',
    tone TEXT DEFAULT 'professionnel',
    forbidden_words TEXT[] DEFAULT '{}',
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 7. Indexes pour les performances
CREATE INDEX IF NOT EXISTS idx_social_accounts_workspace ON public.social_accounts(workspace_id);
CREATE INDEX IF NOT EXISTS idx_social_accounts_platform ON public.social_accounts(platform);
CREATE INDEX IF NOT EXISTS idx_social_tokens_account ON public.social_tokens(account_id);
CREATE INDEX IF NOT EXISTS idx_content_projects_workspace ON public.content_projects(workspace_id);
CREATE INDEX IF NOT EXISTS idx_publishing_jobs_workspace ON public.publishing_jobs(workspace_id);
CREATE INDEX IF NOT EXISTS idx_publishing_jobs_status ON public.publishing_jobs(status);

-- 8. Trigger: updated_at auto-update
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_social_accounts_updated
    BEFORE UPDATE ON public.social_accounts
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE TRIGGER trg_social_tokens_updated
    BEFORE UPDATE ON public.social_tokens
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE TRIGGER trg_content_projects_updated
    BEFORE UPDATE ON public.content_projects
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE TRIGGER trg_publishing_jobs_updated
    BEFORE UPDATE ON public.publishing_jobs
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE TRIGGER trg_credit_wallets_updated
    BEFORE UPDATE ON public.credit_wallets
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE TRIGGER trg_brand_settings_updated
    BEFORE UPDATE ON public.brand_settings
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
