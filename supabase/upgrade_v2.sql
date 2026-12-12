-- ============================================================================
-- THI-DUA-APP (LOP 8A9) — SCRIPT NANG CAP & TOI UU CSDL SUPABASE FREE (V2)
-- Huong dan: Copy toan bo noi dung va chay 1 lan trong Supabase SQL Editor.
-- Script an toan chay lai nhieu lan (idempotent voi IF NOT EXISTS).
-- ============================================================================

-- 1. DAM BAO DU COT created_at TREN TAT CA CAC BANG
ALTER TABLE IF EXISTS public.users
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE IF EXISTS public.students
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE IF EXISTS public.weeks
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE IF EXISTS public.emulation_scores
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE IF EXISTS public.team_weekly_images
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE IF EXISTS public.disciplinary_records
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 2. DON BAN GHI TRUNG (NEU CO) TRUOC KHI TAO UNIQUE INDEX CHO BATCH UPSERT
-- Giu lai ban ghi moi nhat cho moi cap (student_id, week_id)
DELETE FROM public.emulation_scores a
USING public.emulation_scores b
WHERE a.ctid < b.ctid
  AND a.student_id = b.student_id
  AND a.week_id = b.week_id;

-- Giu lai anh moi nhat cho moi cap (week_id, team_number)
DELETE FROM public.team_weekly_images a
USING public.team_weekly_images b
WHERE a.ctid < b.ctid
  AND a.week_id = b.week_id
  AND a.team_number = b.team_number;

-- 3. TAO INDEX TANG TOC TRUY VAN (GIAM CPU & TANG TOC DOC TREN SUPABASE FREE)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_unique
  ON public.users (username);

CREATE INDEX IF NOT EXISTS idx_students_class_team_created
  ON public.students (class_name, team_number, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_weeks_created_at
  ON public.weeks (created_at ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_scores_student_week_unique
  ON public.emulation_scores (student_id, week_id);

CREATE INDEX IF NOT EXISTS idx_scores_week_id
  ON public.emulation_scores (week_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_team_images_week_team_unique
  ON public.team_weekly_images (week_id, team_number);

CREATE INDEX IF NOT EXISTS idx_disciplinary_created_at_desc
  ON public.disciplinary_records (created_at DESC);

-- 4. TAO SUPABASE STORAGE BUCKET CONG KHAI 'thi-dua' (LUU ANH WEBP TOI UU)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'thi-dua',
  'thi-dua',
  true,
  3145728, -- 3MB
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 3145728,
    allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png'];

-- Cho phep doc anh public tu CDN Supabase Storage
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read thi-dua images'
  ) THEN
    CREATE POLICY "Public read thi-dua images"
      ON storage.objects FOR SELECT
      USING (bucket_id = 'thi-dua');
  END IF;
END $$;

-- ============================================================================
-- 5. TUY CHON BAT RLS (ROW LEVEL SECURITY) — KHOA TRUY CAP TRUC TIEP TU TRINH DUYET
-- LUU Y QUAN TRONG:
-- CHI bo comment va chay phan duoi SAU KHI ban da them bien moi truong
-- SUPABASE_SERVICE_ROLE_KEY vao Vercel & .env.local!
-- Khi bat RLS ma chua co policy cho anon, trinh duyệt dung anon_key se KHONG
-- the doc/ghi truc tiep DB (dac biet la bang users), moi thao tac di qua
-- Next.js Server API Routes (dung service_role_key) cuc ky an toan.
-- ============================================================================

/*
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weeks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emulation_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_weekly_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinary_records ENABLE ROW LEVEL SECURITY;

-- Khong tao policy cho role 'anon' -> mac dinh chan 100% truy cap truc tiep tu browser.
-- Next.js Server API Routes dung SUPABASE_SERVICE_ROLE_KEY se tu dong vuot qua RLS.
*/
