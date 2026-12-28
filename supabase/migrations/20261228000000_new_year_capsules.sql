-- New Year time-capsule letters (future shared sync).
-- The /new-year page currently stores capsules on-device (localStorage)
-- so the feature works instantly with no migration. Apply this migration
-- when you want capsules shared between both partners' phones, then point
-- TimeCapsule.tsx at this table (same columns as CapsuleLetter in
-- src/lib/newYear.ts). Kept intentionally permissive like journal_days.

CREATE TABLE IF NOT EXISTS public.new_year_capsules (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title      text NOT NULL DEFAULT 'For New Year ✨',
  body       text NOT NULL,
  sealed_by  uuid,
  sealed_at  timestamptz NOT NULL DEFAULT now(),
  unlock_at  timestamptz NOT NULL,
  opened_at  timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.new_year_capsules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Partners can view capsules" ON public.new_year_capsules;
CREATE POLICY "Partners can view capsules"
  ON public.new_year_capsules FOR SELECT
  TO authenticated
  USING (public.is_partner(auth.uid()));

DROP POLICY IF EXISTS "Partners can insert capsules" ON public.new_year_capsules;
CREATE POLICY "Partners can insert capsules"
  ON public.new_year_capsules FOR INSERT
  TO authenticated
  WITH CHECK (public.is_partner(auth.uid()));

DROP POLICY IF EXISTS "Partners can update capsules" ON public.new_year_capsules;
CREATE POLICY "Partners can update capsules"
  ON public.new_year_capsules FOR UPDATE
  TO authenticated
  USING (public.is_partner(auth.uid()))
  WITH CHECK (public.is_partner(auth.uid()));

DROP POLICY IF EXISTS "Partners can delete capsules" ON public.new_year_capsules;
CREATE POLICY "Partners can delete capsules"
  ON public.new_year_capsules FOR DELETE
  TO authenticated
  USING (public.is_partner(auth.uid()));
