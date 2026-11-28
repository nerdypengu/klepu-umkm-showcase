-- ============================================================================
-- UMKM KLEPU: Admin Full CRUD for Investment Proposals (public.minat)
-- Allows village admins to manually record, edit, and delete deals/contracts
-- that come from WhatsApp or offline meetings. Safe & idempotent.
-- ============================================================================

-- 1. Allow admin RPCs to bypass public form rate limits inside their transaction
CREATE OR REPLACE FUNCTION public.enforce_form_rate_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_kind TEXT := TG_ARGV[0];
    v_key TEXT := regexp_replace(coalesce(to_jsonb(NEW)->>'phone', to_jsonb(NEW)->>'contact_phone', ''), '\D', '', 'g');
BEGIN
    IF current_setting('app.bypass_rate_limit', true) = 'on' THEN
        RETURN NEW;
    END IF;

    DELETE FROM public.rate_limit_events WHERE created_at < now() - INTERVAL '1 day';

    IF (SELECT count(*) FROM public.rate_limit_events
        WHERE kind = v_kind AND key = v_key AND created_at > now() - INTERVAL '1 hour') >= 5 THEN
        RAISE EXCEPTION 'Terlalu banyak pengiriman dari nomor ini. Coba lagi dalam satu jam.';
    END IF;

    IF (SELECT count(*) FROM public.rate_limit_events
        WHERE kind = v_kind AND created_at > now() - INTERVAL '1 hour') >= 60 THEN
        RAISE EXCEPTION 'Formulir sedang ramai. Coba lagi beberapa saat lagi.';
    END IF;

    INSERT INTO public.rate_limit_events (kind, key) VALUES (v_kind, v_key);
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_form_rate_limit() FROM PUBLIC, anon, authenticated;

-- 2. Admin Create Minat (for WhatsApp / offline contracts)
CREATE OR REPLACE FUNCTION public.admin_create_minat(
    p_admin_token TEXT,
    p_umkm_id TEXT,
    p_full_name TEXT,
    p_mitra_type TEXT,
    p_investment_type TEXT,
    p_phone TEXT,
    p_notes TEXT,
    p_organization_name TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_target_item TEXT DEFAULT NULL,
    p_nominal NUMERIC DEFAULT NULL,
    p_status TEXT DEFAULT 'menunggu_konfirmasi',
    p_admin_notes TEXT DEFAULT NULL,
    p_preferred_contacts TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_new_id UUID;
    v_mitra_type TEXT := coalesce(nullif(trim(p_mitra_type), ''), 'personal');
    v_contacts TEXT[] := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama mitra wajib diisi';
    END IF;

    IF v_mitra_type NOT IN ('personal', 'organisasi', 'persero') THEN
        RAISE EXCEPTION 'Jenis mitra tidak valid';
    END IF;

    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 6 THEN
        RAISE EXCEPTION 'Nomor kontak tidak valid';
    END IF;

    IF coalesce(trim(p_notes), '') = '' THEN
        RAISE EXCEPTION 'Uraian atau catatan kerjasama wajib diisi';
    END IF;

    IF p_status NOT IN ('menunggu_konfirmasi', 'dalam_diskusi', 'disetujui', 'ditolak', 'selesai') THEN
        RAISE EXCEPTION 'Status tidak valid';
    END IF;

    IF p_nominal IS NOT NULL AND p_nominal < 0 THEN
        RAISE EXCEPTION 'Nominal tidak valid';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.umkm WHERE id = p_umkm_id) THEN
        RAISE EXCEPTION 'UMKM tidak ditemukan';
    END IF;

    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        v_contacts := ARRAY['whatsapp']::TEXT[];
    END IF;

    PERFORM set_config('app.bypass_rate_limit', 'on', true);

    INSERT INTO public.minat (
        user_id,
        umkm_id,
        full_name,
        mitra_type,
        organization_name,
        email,
        preferred_contacts,
        investment_type,
        target_item,
        nominal_investment,
        notes,
        contact_phone,
        status,
        admin_notes
    ) VALUES (
        NULL,
        p_umkm_id,
        left(trim(p_full_name), 120),
        v_mitra_type,
        CASE WHEN v_mitra_type IN ('organisasi', 'persero') THEN nullif(left(trim(p_organization_name), 160), '') ELSE NULL END,
        nullif(left(trim(p_email), 160), ''),
        v_contacts,
        p_investment_type,
        nullif(left(trim(p_target_item), 300), ''),
        p_nominal,
        left(trim(p_notes), 3000),
        left(trim(p_phone), 40),
        p_status,
        nullif(left(trim(p_admin_notes), 2000), '')
    )
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object('success', true, 'id', v_new_id);
END;
$$;

-- 3. Admin Update Minat (full edit of any investment proposal)
CREATE OR REPLACE FUNCTION public.admin_update_minat(
    p_admin_token TEXT,
    p_minat_id UUID,
    p_umkm_id TEXT,
    p_full_name TEXT,
    p_mitra_type TEXT,
    p_investment_type TEXT,
    p_phone TEXT,
    p_notes TEXT,
    p_organization_name TEXT DEFAULT NULL,
    p_email TEXT DEFAULT NULL,
    p_target_item TEXT DEFAULT NULL,
    p_nominal NUMERIC DEFAULT NULL,
    p_status TEXT DEFAULT 'menunggu_konfirmasi',
    p_admin_notes TEXT DEFAULT NULL,
    p_preferred_contacts TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_mitra_type TEXT := coalesce(nullif(trim(p_mitra_type), ''), 'personal');
    v_contacts TEXT[] := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    IF NOT EXISTS (SELECT 1 FROM public.minat WHERE id = p_minat_id) THEN
        RAISE EXCEPTION 'Data pengajuan minat tidak ditemukan';
    END IF;

    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama mitra wajib diisi';
    END IF;

    IF v_mitra_type NOT IN ('personal', 'organisasi', 'persero') THEN
        RAISE EXCEPTION 'Jenis mitra tidak valid';
    END IF;

    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 6 THEN
        RAISE EXCEPTION 'Nomor kontak tidak valid';
    END IF;

    IF coalesce(trim(p_notes), '') = '' THEN
        RAISE EXCEPTION 'Uraian atau catatan kerjasama wajib diisi';
    END IF;

    IF p_status NOT IN ('menunggu_konfirmasi', 'dalam_diskusi', 'disetujui', 'ditolak', 'selesai') THEN
        RAISE EXCEPTION 'Status tidak valid';
    END IF;

    IF p_nominal IS NOT NULL AND p_nominal < 0 THEN
        RAISE EXCEPTION 'Nominal tidak valid';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.umkm WHERE id = p_umkm_id) THEN
        RAISE EXCEPTION 'UMKM tidak ditemukan';
    END IF;

    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        v_contacts := ARRAY['whatsapp']::TEXT[];
    END IF;

    UPDATE public.minat
    SET
        umkm_id = p_umkm_id,
        full_name = left(trim(p_full_name), 120),
        mitra_type = v_mitra_type,
        organization_name = CASE WHEN v_mitra_type IN ('organisasi', 'persero') THEN nullif(left(trim(p_organization_name), 160), '') ELSE NULL END,
        email = nullif(left(trim(p_email), 160), ''),
        preferred_contacts = v_contacts,
        investment_type = p_investment_type,
        target_item = nullif(left(trim(p_target_item), 300), ''),
        nominal_investment = p_nominal,
        notes = left(trim(p_notes), 3000),
        contact_phone = left(trim(p_phone), 40),
        status = p_status,
        admin_notes = nullif(left(trim(p_admin_notes), 2000), ''),
        updated_at = now()
    WHERE id = p_minat_id;

    RETURN jsonb_build_object('success', true, 'id', p_minat_id);
END;
$$;

-- 4. Admin Delete Minat
CREATE OR REPLACE FUNCTION public.admin_delete_minat(
    p_admin_token TEXT,
    p_minat_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    DELETE FROM public.minat WHERE id = p_minat_id;

    RETURN jsonb_build_object('success', true, 'id', p_minat_id);
END;
$$;

