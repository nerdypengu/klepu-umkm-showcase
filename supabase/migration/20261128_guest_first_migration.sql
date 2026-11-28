-- ============================================================================
-- UMKM KLEPU: Guest-First Lead Verification & Contact Preferences Migration
-- Idempotent migration for existing Supabase instances (safe to re-run).
-- ============================================================================

-- 1. Make public.minat guest-friendly & add contact preference columns
ALTER TABLE public.minat
    ALTER COLUMN user_id DROP NOT NULL;

ALTER TABLE public.minat
    ADD COLUMN IF NOT EXISTS full_name TEXT,
    ADD COLUMN IF NOT EXISTS mitra_type TEXT DEFAULT 'personal',
    ADD COLUMN IF NOT EXISTS organization_name TEXT,
    ADD COLUMN IF NOT EXISTS email TEXT,
    ADD COLUMN IF NOT EXISTS preferred_contacts TEXT[] NOT NULL DEFAULT ARRAY['whatsapp']::TEXT[];

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'minat_mitra_type_check'
          AND conrelid = 'public.minat'::regclass
    ) THEN
        ALTER TABLE public.minat
            ADD CONSTRAINT minat_mitra_type_check
            CHECK (mitra_type IN ('personal', 'organisasi', 'persero'));
    END IF;
END $$;

-- 2. Add contact preference column to public.wholesale_requests
ALTER TABLE public.wholesale_requests
    ADD COLUMN IF NOT EXISTS preferred_contacts TEXT[] NOT NULL DEFAULT ARRAY['whatsapp']::TEXT[];

-- 3. Extend rate limit trigger function to also handle public.minat (contact_phone)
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

DROP TRIGGER IF EXISTS trg_minat_rate_limit ON public.minat;
CREATE TRIGGER trg_minat_rate_limit
    BEFORE INSERT ON public.minat
    FOR EACH ROW EXECUTE FUNCTION public.enforce_form_rate_limit('minat');

-- 4. Replace submit_minat with guest-first version (no session token required)
DROP FUNCTION IF EXISTS public.submit_minat(TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.submit_minat(UUID, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.submit_minat(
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
    p_proposal_url TEXT DEFAULT NULL,
    p_proposal_filename TEXT DEFAULT NULL,
    p_preferred_contacts TEXT[] DEFAULT ARRAY['whatsapp']::TEXT[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_new_id UUID;
    v_contacts TEXT[];
    v_mitra_type TEXT := coalesce(nullif(trim(p_mitra_type), ''), 'personal');
BEGIN
    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama lengkap wajib diisi';
    END IF;

    IF v_mitra_type NOT IN ('personal', 'organisasi', 'persero') THEN
        RAISE EXCEPTION 'Jenis mitra tidak valid';
    END IF;

    IF v_mitra_type IN ('organisasi', 'persero') AND length(trim(coalesce(p_organization_name, ''))) = 0 THEN
        RAISE EXCEPTION 'Nama instansi / usaha wajib diisi';
    END IF;

    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 8 THEN
        RAISE EXCEPTION 'Nomor HP / WhatsApp tidak valid';
    END IF;

    IF coalesce(trim(p_notes), '') = '' THEN
        RAISE EXCEPTION 'Rencana kerjasama dan harapan wajib diisi';
    END IF;

    IF p_nominal IS NOT NULL AND p_nominal < 0 THEN
        RAISE EXCEPTION 'Nominal tidak valid';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.umkm WHERE id = p_umkm_id) THEN
        RAISE EXCEPTION 'UMKM tidak ditemukan';
    END IF;

    IF p_proposal_url IS NOT NULL AND p_proposal_url NOT LIKE '%/storage/v1/object/public/investment-proposals/%' THEN
        RAISE EXCEPTION 'Tautan proposal tidak valid';
    END IF;

    v_contacts := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        RAISE EXCEPTION 'Pilih minimal satu cara komunikasi yang valid';
    END IF;

    IF 'email' = ANY(v_contacts) AND coalesce(trim(p_email), '') = '' THEN
        RAISE EXCEPTION 'Email wajib diisi jika Anda memilih dihubungi lewat email';
    END IF;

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
        proposal_url,
        proposal_filename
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
        nullif(trim(p_proposal_url), ''),
        nullif(left(trim(p_proposal_filename), 255), '')
    )
    RETURNING id INTO v_new_id;

    RETURN jsonb_build_object('success', true, 'id', v_new_id);
END;
$$;

-- 5. Replace submit_wholesale_request to persist preferred_contacts
DROP FUNCTION IF EXISTS public.submit_wholesale_request(TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.submit_wholesale_request(
    p_requester_type TEXT,
    p_full_name TEXT,
    p_phone TEXT,
    p_items JSONB,
    p_organization_name TEXT DEFAULT NULL,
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
    v_new_id UUID;
    v_item JSONB;
    v_contacts TEXT[];
BEGIN
    IF length(trim(coalesce(p_full_name, ''))) < 2 THEN
        RAISE EXCEPTION 'Nama wajib diisi';
    END IF;

    IF length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 8 THEN
        RAISE EXCEPTION 'Nomor kontak tidak valid';
    END IF;

    IF p_requester_type = 'organisasi' AND length(trim(coalesce(p_organization_name, ''))) = 0 THEN
        RAISE EXCEPTION 'Nama organisasi wajib diisi';
    END IF;

    IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Pilih minimal satu produk';
    END IF;

    IF jsonb_array_length(p_items) > 30 THEN
        RAISE EXCEPTION 'Maksimal 30 produk per permintaan';
    END IF;

    v_contacts := coalesce(p_preferred_contacts, ARRAY['whatsapp']::TEXT[]);
    IF coalesce(array_length(v_contacts, 1), 0) = 0 OR NOT (v_contacts <@ ARRAY['whatsapp', 'telepon', 'email']::TEXT[]) THEN
        RAISE EXCEPTION 'Pilih minimal satu cara komunikasi yang valid';
    END IF;

    IF 'email' = ANY(v_contacts) AND coalesce(trim(p_email), '') = '' THEN
        RAISE EXCEPTION 'Email wajib diisi jika Anda memilih dihubungi lewat email';
    END IF;

    INSERT INTO public.wholesale_requests (
        requester_type,
        full_name,
        organization_name,
        phone,
        email,
        notes,
        preferred_contacts
    ) VALUES (
        p_requester_type,
        left(trim(p_full_name), 120),
        CASE WHEN p_requester_type = 'organisasi' THEN left(trim(p_organization_name), 160) END,
        left(trim(p_phone), 40),
        nullif(left(trim(p_email), 160), ''),
        nullif(left(trim(p_notes), 1500), ''),
        v_contacts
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

-- 6. Update get_all_minat so guest rows (user_id IS NULL) and legacy rows appear together
CREATE OR REPLACE FUNCTION public.get_all_minat(p_admin_token TEXT)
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
                'id', m.id,
                'userId', m.user_id,
                'umkmId', m.umkm_id,
                'umkmName', coalesce(u.data->>'name', u.slug),
                'umkmCategory', coalesce(u.data->>'category', 'Umum'),
                'mitraUsername', usr.username,
                'mitraFullName', coalesce(m.full_name, usr.full_name, 'Tamu'),
                'mitraType', coalesce(m.mitra_type, usr.mitra_type, 'personal'),
                'organizationName', coalesce(m.organization_name, usr.organization_name),
                'email', m.email,
                'preferredContacts', coalesce(m.preferred_contacts, ARRAY['whatsapp']::TEXT[]),
                'investmentType', m.investment_type,
                'targetItem', m.target_item,
                'nominalInvestment', m.nominal_investment,
                'notes', m.notes,
                'contactPhone', m.contact_phone,
                'proposalUrl', m.proposal_url,
                'proposalFilename', m.proposal_filename,
                'status', m.status,
                'adminNotes', m.admin_notes,
                'createdAt', m.created_at,
                'updatedAt', m.updated_at
            ) ORDER BY m.created_at DESC
        ), '[]'::jsonb)
        FROM public.minat m
        LEFT JOIN public.users usr ON usr.id = m.user_id
        LEFT JOIN public.umkm u ON u.id = m.umkm_id
    );
END;
$$;

-- 7. Update get_all_wholesale_requests to include preferredContacts
CREATE OR REPLACE FUNCTION public.get_all_wholesale_requests(p_admin_token TEXT)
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
                'id', w.id,
                'requesterType', w.requester_type,
                'fullName', w.full_name,
                'organizationName', w.organization_name,
                'phone', w.phone,
                'email', w.email,
                'preferredContacts', coalesce(w.preferred_contacts, ARRAY['whatsapp']::TEXT[]),
                'notes', w.notes,
                'status', w.status,
                'createdAt', w.created_at,
                'updatedAt', w.updated_at,
                'items', (
                    SELECT coalesce(jsonb_agg(
                        jsonb_build_object(
                            'id', i.id,
                            'umkmId', i.umkm_id,
                            'productName', i.product_name,
                            'quantity', i.quantity,
                            'unit', i.unit
                        ) ORDER BY i.created_at
                    ), '[]'::jsonb)
                    FROM public.wholesale_request_items i
                    WHERE i.request_id = w.id
                )
            ) ORDER BY w.created_at DESC
        ), '[]'::jsonb)
        FROM public.wholesale_requests w
    );
END;
$$;

