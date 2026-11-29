-- ============================================================================
-- Site-wide Web Settings (editable from /admin -> Pengaturan Web)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  site_name TEXT NOT NULL DEFAULT 'Lapak UMKM Klepu',
  site_tagline TEXT NOT NULL DEFAULT 'Desa Klepu · Sooko',
  village_website_url TEXT NOT NULL DEFAULT 'https://klepu-sooko.desa.id/',
  admin_whatsapp TEXT NOT NULL DEFAULT '',
  admin_email TEXT NOT NULL DEFAULT '',
  village_address TEXT NOT NULL DEFAULT 'Desa Klepu, Kecamatan Sooko, Kabupaten Ponorogo, Jawa Timur',
  footer_description TEXT NOT NULL DEFAULT 'Etalase UMKM dan peluang kemitraan Desa Klepu, Kecamatan Sooko, Kabupaten Ponorogo, Jawa Timur.',
  favicon_url TEXT NOT NULL DEFAULT '',
  social_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read site_settings" ON public.site_settings;
CREATE POLICY "Public read site_settings"
  ON public.site_settings
  FOR SELECT
  USING (true);

GRANT SELECT ON public.site_settings TO anon, authenticated, service_role;
REVOKE INSERT, UPDATE, DELETE ON public.site_settings FROM anon, authenticated;

INSERT INTO public.site_settings (
  id,
  site_name,
  site_tagline,
  village_website_url,
  admin_whatsapp,
  admin_email,
  village_address,
  footer_description,
  social_links
)
VALUES (
  'default',
  'Lapak UMKM Klepu',
  'Desa Klepu · Sooko',
  'https://klepu-sooko.desa.id/',
  '',
  '',
  'Desa Klepu, Kecamatan Sooko, Kabupaten Ponorogo, Jawa Timur',
  'Etalase UMKM dan peluang kemitraan Desa Klepu, Kecamatan Sooko, Kabupaten Ponorogo, Jawa Timur.',
  '[]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.admin_save_site_settings(
  p_admin_token TEXT,
  p_site_name TEXT,
  p_site_tagline TEXT,
  p_village_website_url TEXT,
  p_admin_whatsapp TEXT DEFAULT '',
  p_admin_email TEXT DEFAULT '',
  p_village_address TEXT DEFAULT '',
  p_footer_description TEXT DEFAULT '',
  p_social_links JSONB DEFAULT '[]'::jsonb,
  p_favicon_url TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.verify_admin_session(p_admin_token);

  IF COALESCE(TRIM(p_site_name), '') = '' THEN
    RAISE EXCEPTION 'Nama website tidak boleh kosong.';
  END IF;

  INSERT INTO public.site_settings (
    id,
    site_name,
    site_tagline,
    village_website_url,
    admin_whatsapp,
    admin_email,
    village_address,
    footer_description,
    favicon_url,
    social_links,
    updated_at
  )
  VALUES (
    'default',
    TRIM(p_site_name),
    COALESCE(TRIM(p_site_tagline), ''),
    COALESCE(NULLIF(TRIM(p_village_website_url), ''), 'https://klepu-sooko.desa.id/'),
    COALESCE(TRIM(p_admin_whatsapp), ''),
    COALESCE(TRIM(p_admin_email), ''),
    COALESCE(TRIM(p_village_address), ''),
    COALESCE(TRIM(p_footer_description), ''),
    COALESCE(TRIM(p_favicon_url), ''),
    COALESCE(p_social_links, '[]'::jsonb),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    site_name = EXCLUDED.site_name,
    site_tagline = EXCLUDED.site_tagline,
    village_website_url = EXCLUDED.village_website_url,
    admin_whatsapp = EXCLUDED.admin_whatsapp,
    admin_email = EXCLUDED.admin_email,
    village_address = EXCLUDED.village_address,
    footer_description = EXCLUDED.footer_description,
    favicon_url = EXCLUDED.favicon_url,
    social_links = EXCLUDED.social_links,
    updated_at = now();

  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_save_site_settings(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_save_site_settings(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, TEXT) TO anon, authenticated, service_role;

