-- ============================================================================
-- UMKM KLEPU: Potential Interests Admin View, Wholesale Delete, & Upload Limits
-- Safe & idempotent (safe to re-run).
-- ============================================================================

-- 1. Add preferred_contacts to public.potential_interests
ALTER TABLE public.potential_interests
    ADD COLUMN IF NOT EXISTS preferred_contacts TEXT[] NOT NULL DEFAULT ARRAY['whatsapp']::TEXT[];

-- 2. Replace submit_potential_interest to store preferred_contacts & return id
DROP FUNCTION IF EXISTS public.submit_potential_interest(UUID, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.submit_potential_interest(
    p_potential_id UUID,
    p_full_name TEXT,
    p_phone TEXT,
    p_email TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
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
    v_contacts TEXT[];
BEGIN
    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama wajib diisi';
    END IF;
    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 8 THEN
        RAISE EXCEPTION 'Nomor kontak tidak valid';
    END IF;

    v_contacts := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        RAISE EXCEPTION 'Pilih minimal satu cara komunikasi yang valid';
    END IF;
    IF 'email' = ANY(v_contacts) AND coalesce(trim(p_email), '') = '' THEN
        RAISE EXCEPTION 'Email wajib diisi jika Anda memilih dihubungi lewat email';
    END IF;

    SELECT title INTO v_title FROM public.umkm_potentials WHERE id = p_potential_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Peluang tidak ditemukan';
    END IF;

    INSERT INTO public.potential_interests (
        potential_id,
        potential_title,
        full_name,
        phone,
        email,
        preferred_contacts,
        notes
    ) VALUES (
        p_potential_id,
        v_title,
        left(trim(p_full_name), 120),
        left(trim(p_phone), 40),
        nullif(left(trim(p_email), 160), ''),
        v_contacts,
        nullif(left(trim(p_notes), 1500), '')
    )
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object('success', true, 'id', v_new_id);
END;
$$;

-- 3. Admin RPCs for potential_interests
CREATE OR REPLACE FUNCTION public.get_all_potential_interests(p_admin_token TEXT)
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
                'potentialId', p.potential_id,
                'potentialTitle', p.potential_title,
                'fullName', p.full_name,
                'phone', p.phone,
                'email', p.email,
                'preferredContacts', coalesce(p.preferred_contacts, ARRAY['whatsapp']::TEXT[]),
                'notes', p.notes,
                'status', p.status,
                'createdAt', p.created_at
            ) ORDER BY p.created_at DESC
        ), '[]'::jsonb)
        FROM public.potential_interests p
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.update_potential_interest_status(
    p_admin_token TEXT,
    p_interest_id UUID,
    p_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    IF p_status NOT IN ('baru', 'dihubungi', 'selesai', 'dibatalkan') THEN
        RAISE EXCEPTION 'Status tidak valid';
    END IF;

    UPDATE public.potential_interests
    SET status = p_status
    WHERE id = p_interest_id;

    RETURN jsonb_build_object('success', true, 'id', p_interest_id, 'status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_potential_interest(
    p_admin_token TEXT,
    p_interest_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    DELETE FROM public.potential_interests WHERE id = p_interest_id;

    RETURN jsonb_build_object('success', true, 'id', p_interest_id);
END;
$$;

-- 4. Admin Delete Wholesale Request (for removing spam/test orders)
CREATE OR REPLACE FUNCTION public.admin_delete_wholesale_request(
    p_admin_token TEXT,
    p_request_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM public.verify_admin_session(p_admin_token);

    DELETE FROM public.wholesale_requests WHERE id = p_request_id;

    RETURN jsonb_build_object('success', true, 'id', p_request_id);
END;
$$;

-- 5. Server-only rate limiter for guest proposal uploads (5 / hour per IP, 60 / hour global)
CREATE OR REPLACE FUNCTION public.check_guest_upload_rate_limit(p_ip TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_key TEXT := coalesce(nullif(left(trim(coalesce(p_ip, '')), 64), ''), 'unknown');
BEGIN
    DELETE FROM public.rate_limit_events WHERE created_at < now() - INTERVAL '1 day';

    IF (SELECT count(*) FROM public.rate_limit_events
        WHERE kind = 'proposal_upload' AND key = v_key AND created_at > now() - INTERVAL '1 hour') >= 5 THEN
        RAISE EXCEPTION 'Terlalu banyak unggahan dokumen dari perangkat ini. Coba lagi dalam satu jam.';
    END IF;

    IF (SELECT count(*) FROM public.rate_limit_events
        WHERE kind = 'proposal_upload' AND created_at > now() - INTERVAL '1 hour') >= 60 THEN
        RAISE EXCEPTION 'Layanan unggah dokumen sedang sibuk. Coba lagi beberapa saat lagi.';
    END IF;

    INSERT INTO public.rate_limit_events (kind, key) VALUES ('proposal_upload', v_key);
    RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.check_guest_upload_rate_limit(TEXT) FROM PUBLIC, anon, authenticated;

