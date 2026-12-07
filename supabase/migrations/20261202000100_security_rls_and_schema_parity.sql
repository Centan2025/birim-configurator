-- ============================================================================
-- Migration: 20261202000100_security_rls_and_schema_parity.sql
-- Purpose:
--   1. Add missing `modul_users` and `modul_member_invitations` tables with FORCE RLS.
--   2. Align `modul_organization_members` columns (`user_email`, `user_full_name`, `branch_code`)
--      with BFF repository payloads and enforce UUID integrity.
--   3. Harden `app_public.current_tenant_id()` so scoped PostgREST JWTs (`role = 'authenticated'`)
--      and transactional `app.current_tenant_id` settings enforce zero-trust tenant isolation
--      without relying on `service_role` (BYPASSRLS).
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS app_public;

CREATE OR REPLACE FUNCTION app_public.current_tenant_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT NULLIF(
    COALESCE(
      current_setting('request.jwt.claim.tenant_id', true),
      (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'tenant_id'),
      current_setting('app.current_tenant_id', true)
    ),
    ''
  )::uuid;
$$;

-- 1. Platform & Organization Users Directory (Auth Hash Storage)
CREATE TABLE IF NOT EXISTS public.modul_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  password_salt_hex text NOT NULL,
  password_hash_hex text NOT NULL,
  is_platform_super_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.modul_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modul_users FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS modul_users_self_read ON public.modul_users;
CREATE POLICY modul_users_self_read
  ON public.modul_users
  FOR SELECT
  USING (id = auth.uid());

DROP POLICY IF EXISTS modul_users_self_update ON public.modul_users;
CREATE POLICY modul_users_self_update
  ON public.modul_users
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND is_platform_super_admin = false);

-- 2. Align `modul_organization_members` with BFF Repository Columns
ALTER TABLE public.modul_organization_members
  ADD COLUMN IF NOT EXISTS user_email text,
  ADD COLUMN IF NOT EXISTS user_full_name text,
  ADD COLUMN IF NOT EXISTS branch_code text NOT NULL DEFAULT 'HQ';

-- 3. Member Invitations Table (Strict Tenant Isolation)
CREATE TABLE IF NOT EXISTS public.modul_member_invitations (
  invite_token text PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.modul_organizations(id) ON DELETE CASCADE,
  invited_email text NOT NULL,
  role text NOT NULL CHECK (role IN (
    'platform_admin', 'org_owner', 'org_admin', 'production_lead',
    'architect', 'designer', 'sales_rep', 'dealer_admin',
    'dealer_staff', 'external_guest', 'readonly_viewer'
  )),
  invited_by_user_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_modul_invitations_tenant_email
  ON public.modul_member_invitations (tenant_id, lower(invited_email));

ALTER TABLE public.modul_member_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modul_member_invitations FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS modul_invitations_tenant_isolation ON public.modul_member_invitations;
CREATE POLICY modul_invitations_tenant_isolation
  ON public.modul_member_invitations
  FOR ALL
  USING (tenant_id = app_public.current_tenant_id())
  WITH CHECK (
    tenant_id = app_public.current_tenant_id()
    AND app_public.has_tenant_role(tenant_id, ARRAY['platform_admin', 'org_owner', 'org_admin', 'dealer_admin'])
  );

-- 4. Ensure ENABLE & FORCE ROW LEVEL SECURITY on root catalog/tenant tables
ALTER TABLE public.modul_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modul_organizations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.modul_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.modul_plans FORCE ROW LEVEL SECURITY;
