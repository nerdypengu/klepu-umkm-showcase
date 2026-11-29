-- ============================================================================
-- UMKM KLEPU: Full Admin CRUD for Peluang (umkm_potentials),
-- Minat Peluang (potential_interests), and Permintaan Grosir (wholesale_requests)
-- Safe & idempotent (safe to re-run).
-- ============================================================================

-- ============================================================================
-- 1. Peluang UMKM Baru (public.umkm_potentials) Admin CRUD RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_get_all_potentials(p_admin_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    RETURN (
        SELECT coalesce(jsonb_agg(
            jsonb_build_object(
                'id', p.id,
                'slug', p.slug,
                'title', p.title,
                'description', p.description,
                'imageUrl', p.image_url,
                'ideas', coalesce(p.ideas, '{}'::TEXT[]),
                'sortOrder', p.sort_order,
                'isActive', p.is_active,
                'createdAt', p.created_at
            ) ORDER BY p.sort_order ASC, p.created_at DESC
        ), '[]'::jsonb)
        FROM public.umkm_potentials p
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_save_potential(
    p_admin_token TEXT,
    p_title TEXT,
    p_description TEXT,
    p_id UUID DEFAULT NULL,
    p_slug TEXT DEFAULT NULL,
    p_image_url TEXT DEFAULT NULL,
    p_ideas TEXT[] DEFAULT '{}'::TEXT[],
    p_sort_order INTEGER DEFAULT 0,
    p_is_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_clean_title TEXT := left(trim(coalesce(p_title, '')), 160);
    v_clean_desc TEXT := left(trim(coalesce(p_description, '')), 2000);
    v_clean_slug TEXT;
    v_saved_id UUID;
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    IF length(v_clean_title) < 2 THEN
        RAISE EXCEPTION 'Judul peluang wajib diisi (minimal 2 karakter)';
    END IF;
    IF length(v_clean_desc) = 0 THEN
        RAISE EXCEPTION 'Deskripsi peluang wajib diisi';
    END IF;

    v_clean_slug := lower(regexp_replace(
        coalesce(nullif(trim(p_slug), ''), v_clean_title),
        '[^a-zA-Z0-9]+', '-', 'g'
    ));
    v_clean_slug := trim(BOTH '-' FROM v_clean_slug);
    IF length(v_clean_slug) = 0 THEN
        v_clean_slug := 'peluang-' || floor(extract(epoch FROM now()))::TEXT;
    END IF;

    IF p_id IS NULL THEN
        IF EXISTS (SELECT 1 FROM public.umkm_potentials WHERE slug = v_clean_slug) THEN
            v_clean_slug := v_clean_slug || '-' || substr(gen_random_uuid()::TEXT, 1, 6);
        END IF;

        INSERT INTO public.umkm_potentials (
            slug, title, description, image_url, ideas, sort_order, is_active
        ) VALUES (
            v_clean_slug,
            v_clean_title,
            v_clean_desc,
            nullif(trim(p_image_url), ''),
            coalesce(p_ideas, '{}'::TEXT[]),
            coalesce(p_sort_order, 0),
            coalesce(p_is_active, true)
        )
        RETURNING id INTO v_saved_id;
    ELSE
        IF EXISTS (SELECT 1 FROM public.umkm_potentials WHERE slug = v_clean_slug AND id <> p_id) THEN
            RAISE EXCEPTION 'Tautan singkat (slug) sudah digunakan peluang lain';
        END IF;

        UPDATE public.umkm_potentials
        SET
            slug = v_clean_slug,
            title = v_clean_title,
            description = v_clean_desc,
            image_url = nullif(trim(p_image_url), ''),
            ideas = coalesce(p_ideas, '{}'::TEXT[]),
            sort_order = coalesce(p_sort_order, 0),
            is_active = coalesce(p_is_active, true)
        WHERE id = p_id
        RETURNING id INTO v_saved_id;

        IF v_saved_id IS NULL THEN
            RAISE EXCEPTION 'Data peluang tidak ditemukan';
        END IF;
    END IF;

    RETURN jsonb_build_object('success', true, 'id', v_saved_id, 'slug', v_clean_slug);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_potential(
    p_admin_token TEXT,
    p_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);
    DELETE FROM public.umkm_potentials WHERE id = p_id;
    RETURN jsonb_build_object('success', true, 'id', p_id);
END;
$$;

-- ============================================================================
-- 2. Minat Peluang (public.potential_interests) Admin Create & Update RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_create_potential_interest(
    p_admin_token TEXT,
    p_full_name TEXT,
    p_phone TEXT,
    p_potential_id UUID DEFAULT NULL,
    p_potential_title TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_status TEXT DEFAULT 'baru',
    p_preferred_contacts TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_title TEXT;
    v_new_id UUID;
    v_contacts TEXT[] := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama pemohon wajib diisi';
    END IF;
    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 6 THEN
        RAISE EXCEPTION 'Nomor kontak tidak valid';
    END IF;
    IF p_status NOT IN ('baru', 'dihubungi', 'selesai', 'dibatalkan') THEN
        RAISE EXCEPTION 'Status tidak valid';
    END IF;

    IF p_potential_id IS NOT NULL THEN
        SELECT title INTO v_title FROM public.umkm_potentials WHERE id = p_potential_id;
    END IF;
    v_title := coalesce(nullif(trim(v_title), ''), nullif(trim(coalesce(p_potential_title, '')), ''));
    IF v_title IS NULL THEN
        RAISE EXCEPTION 'Peluang desa wajib dipilih atau diisi';
    END IF;

    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        v_contacts := ARRAY['whatsapp']::TEXT[];
    END IF;

    PERFORM set_config('app.bypass_rate_limit', 'on', true);

    INSERT INTO public.potential_interests (
        potential_id, potential_title, full_name, phone, email, preferred_contacts, notes, status
    ) VALUES (
        p_potential_id,
        left(v_title, 160),
        left(trim(p_full_name), 120),
        left(trim(p_phone), 40),
        nullif(left(trim(p_email), 160), ''),
        v_contacts,
        nullif(left(trim(p_notes), 1500), ''),
        p_status
    )
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object('success', true, 'id', v_new_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_potential_interest(
    p_admin_token TEXT,
    p_interest_id UUID,
    p_full_name TEXT,
    p_phone TEXT,
    p_potential_id UUID DEFAULT NULL,
    p_potential_title TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_status TEXT DEFAULT 'baru',
    p_preferred_contacts TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_title TEXT;
    v_contacts TEXT[] := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    IF NOT EXISTS (SELECT 1 FROM public.potential_interests WHERE id = p_interest_id) THEN
        RAISE EXCEPTION 'Data minat peluang tidak ditemukan';
    END IF;
    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama pemohon wajib diisi';
    END IF;
    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 6 THEN
        RAISE EXCEPTION 'Nomor kontak tidak valid';
    END IF;
    IF p_status NOT IN ('baru', 'dihubungi', 'selesai', 'dibatalkan') THEN
        RAISE EXCEPTION 'Status tidak valid';
    END IF;

    IF p_potential_id IS NOT NULL THEN
        SELECT title INTO v_title FROM public.umkm_potentials WHERE id = p_potential_id;
    END IF;
    v_title := coalesce(nullif(trim(v_title), ''), nullif(trim(coalesce(p_potential_title, '')), ''));
    IF v_title IS NULL THEN
        RAISE EXCEPTION 'Peluang desa wajib dipilih atau diisi';
    END IF;

    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        v_contacts := ARRAY['whatsapp']::TEXT[];
    END IF;

    UPDATE public.potential_interests
    SET
        potential_id = p_potential_id,
        potential_title = left(v_title, 160),
        full_name = left(trim(p_full_name), 120),
        phone = left(trim(p_phone), 40),
        email = nullif(left(trim(p_email), 160), ''),
        preferred_contacts = v_contacts,
        notes = nullif(left(trim(p_notes), 1500), ''),
        status = p_status
    WHERE id = p_interest_id;

    RETURN jsonb_build_object('success', true, 'id', p_interest_id);
END;
$$;

-- ============================================================================
-- 3. Permintaan Grosir (public.wholesale_requests) Admin Create & Update RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_create_wholesale_request(
    p_admin_token TEXT,
    p_requester_type TEXT,
    p_full_name TEXT,
    p_phone TEXT,
    p_items JSONB,
    p_organization_name TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_status TEXT DEFAULT 'baru',
    p_preferred_contacts TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_new_id UUID;
    v_item JSONB;
    v_contacts TEXT[] := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    IF p_requester_type NOT IN ('personal', 'organisasi') THEN
        RAISE EXCEPTION 'Jenis pemohon tidak valid';
    END IF;
    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama pemohon wajib diisi';
    END IF;
    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 6 THEN
        RAISE EXCEPTION 'Nomor kontak tidak valid';
    END IF;
    IF p_status NOT IN ('baru', 'dihubungi', 'selesai', 'dibatalkan') THEN
        RAISE EXCEPTION 'Status tidak valid';
    END IF;
    IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Pilih minimal satu produk';
    END IF;
    IF jsonb_array_length(p_items) > 30 THEN
        RAISE EXCEPTION 'Maksimal 30 produk per pesanan';
    END IF;

    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        v_contacts := ARRAY['whatsapp']::TEXT[];
    END IF;

    PERFORM set_config('app.bypass_rate_limit', 'on', true);

    INSERT INTO public.wholesale_requests (
        requester_type, full_name, organization_name, phone, email, preferred_contacts, notes, status
    ) VALUES (
        p_requester_type,
        left(trim(p_full_name), 120),
        CASE WHEN p_requester_type = 'organisasi' THEN nullif(left(trim(p_organization_name), 160), '') ELSE NULL END,
        left(trim(p_phone), 40),
        nullif(left(trim(p_email), 160), ''),
        v_contacts,
        nullif(left(trim(p_notes), 1500), ''),
        p_status
    )
    RETURNING id INTO v_new_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        INSERT INTO public.wholesale_request_items (request_id, umkm_id, product_name, quantity, unit)
        VALUES (
            v_new_id,
            (SELECT id FROM public.umkm WHERE id = v_item->>'umkmId'),
            left(trim(v_item->>'productName'), 200),
            (v_item->>'quantity')::NUMERIC,
            left(trim(v_item->>'unit'), 30)
        );
    END LOOP;

    RETURN jsonb_build_object('success', true, 'id', v_new_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_wholesale_request(
    p_admin_token TEXT,
    p_request_id UUID,
    p_requester_type TEXT,
    p_full_name TEXT,
    p_phone TEXT,
    p_items JSONB,
    p_organization_name TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_status TEXT DEFAULT 'baru',
    p_preferred_contacts TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_item JSONB;
    v_contacts TEXT[] := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    IF NOT EXISTS (SELECT 1 FROM public.wholesale_requests WHERE id = p_request_id) THEN
        RAISE EXCEPTION 'Data permintaan grosir tidak ditemukan';
    END IF;
    IF p_requester_type NOT IN ('personal', 'organisasi') THEN
        RAISE EXCEPTION 'Jenis pemohon tidak valid';
    END IF;
    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama pemohon wajib diisi';
    END IF;
    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 6 THEN
        RAISE EXCEPTION 'Nomor kontak tidak valid';
    END IF;
    IF p_status NOT IN ('baru', 'dihubungi', 'selesai', 'dibatalkan') THEN
        RAISE EXCEPTION 'Status tidak valid';
    END IF;
    IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Pilih minimal satu produk';
    END IF;
    IF jsonb_array_length(p_items) > 30 THEN
        RAISE EXCEPTION 'Maksimal 30 produk per pesanan';
    END IF;

    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        v_contacts := ARRAY['whatsapp']::TEXT[];
    END IF;

    UPDATE public.wholesale_requests
    SET
        requester_type = p_requester_type,
        full_name = left(trim(p_full_name), 120),
        organization_name = CASE WHEN p_requester_type = 'organisasi' THEN nullif(left(trim(p_organization_name), 160), '') ELSE NULL END,
        phone = left(trim(p_phone), 40),
        email = nullif(left(trim(p_email), 160), ''),
        preferred_contacts = v_contacts,
        notes = nullif(left(trim(p_notes), 1500), ''),
        status = p_status,
        updated_at = now()
    WHERE id = p_request_id;

    DELETE FROM public.wholesale_request_items WHERE request_id = p_request_id;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        INSERT INTO public.wholesale_request_items (request_id, umkm_id, product_name, quantity, unit)
        VALUES (
            p_request_id,
            (SELECT id FROM public.umkm WHERE id = v_item->>'umkmId'),
            left(trim(v_item->>'productName'), 200),
            (v_item->>'quantity')::NUMERIC,
            left(trim(v_item->>'unit'), 30)
        );
    END LOOP;

    RETURN jsonb_build_object('success', true, 'id', p_request_id);
END;
$$;

