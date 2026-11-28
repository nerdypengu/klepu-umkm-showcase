-- ============================================================================
-- UMKM KLEPU: Admin Login & Session Security Hardening
-- 1. Revokes public access to legacy register_mitra RPC
-- 2. Adds IP-based + per-(username, IP) brute-force protection to login_user
-- 3. Restricts login_user strictly to active admin accounts
-- 4. Adds get_admin_session_profile for HttpOnly cookie session hydration
-- Safe & idempotent (safe to re-run).
-- ============================================================================

-- 1. Close public execution on legacy register_mitra RPC
DO $$
BEGIN
    IF to_regprocedure('public.register_mitra(text,text,text,text,text,text,text,text)') IS NOT NULL THEN
        REVOKE EXECUTE ON FUNCTION public.register_mitra(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT)
            FROM PUBLIC, anon, authenticated;
    END IF;
END $$;

-- 2. Track IP address on login failures for IP-level brute-force / spraying protection
ALTER TABLE public.login_failures
    ADD COLUMN IF NOT EXISTS ip_address TEXT;

CREATE INDEX IF NOT EXISTS idx_login_failures_ip_time
    ON public.login_failures (ip_address, created_at);

-- 3. Replace login_user with IP-aware rate limiting & admin-only check
DROP FUNCTION IF EXISTS public.login_user(TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.login_user(
    p_username TEXT,
    p_password TEXT,
    p_ip TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_user RECORD;
    v_session_token TEXT;
    v_name TEXT := lower(trim(coalesce(p_username, '')));
    v_ip TEXT := nullif(left(trim(coalesce(p_ip, '')), 64), '');
BEGIN
    DELETE FROM public.user_sessions WHERE expires_at < now();
    DELETE FROM public.login_failures WHERE created_at < now() - INTERVAL '1 day';

    -- IP-level limit: stops username spraying from a single bot IP (10 fails / 15 min)
    IF v_ip IS NOT NULL AND (
        SELECT count(*) FROM public.login_failures
        WHERE ip_address = v_ip AND created_at > now() - INTERVAL '15 minutes'
    ) >= 10 THEN
        RETURN jsonb_build_object('error', 'Terlalu banyak percobaan masuk dari perangkat ini. Coba lagi dalam 15 menit.');
    END IF;

    -- Per-(username, IP) limit: 5 fails / 15 min (prevents remote bots from locking out real admin IP)
    IF v_ip IS NOT NULL AND (
        SELECT count(*) FROM public.login_failures
        WHERE username = v_name AND ip_address = v_ip AND created_at > now() - INTERVAL '15 minutes'
    ) >= 5 THEN
        RETURN jsonb_build_object('error', 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.');
    END IF;

    -- Global username safety cap in case a bot rotates IPs (20 fails / hour)
    IF (
        SELECT count(*) FROM public.login_failures
        WHERE username = v_name AND created_at > now() - INTERVAL '1 hour'
    ) >= 20 THEN
        RETURN jsonb_build_object('error', 'Terlalu banyak percobaan masuk pada akun ini. Coba lagi nanti.');
    END IF;

    SELECT id, username, password_hash, full_name, role, mitra_type, organization_name, organization_position, phone, address, is_active, created_at
    INTO v_user
    FROM public.users
    WHERE lower(username) = v_name;

    IF NOT FOUND OR v_user.password_hash != crypt(p_password, v_user.password_hash) THEN
        INSERT INTO public.login_failures (username, ip_address) VALUES (v_name, v_ip);
        RETURN jsonb_build_object('error', 'Username atau password salah');
    END IF;

    IF NOT v_user.is_active THEN
        RETURN jsonb_build_object('error', 'Akun sedang dinonaktifkan');
    END IF;

    IF v_user.role <> 'admin' THEN
        INSERT INTO public.login_failures (username, ip_address) VALUES (v_name, v_ip);
        RETURN jsonb_build_object('error', 'Akses masuk khusus pengelola desa');
    END IF;

    DELETE FROM public.login_failures
    WHERE username = v_name AND (v_ip IS NULL OR ip_address = v_ip);

    v_session_token := encode(gen_random_bytes(32), 'hex');

    INSERT INTO public.user_sessions (user_id, token, role, expires_at)
    VALUES (v_user.id, v_session_token, v_user.role, now() + INTERVAL '7 days');

    RETURN jsonb_build_object(
        'user', jsonb_build_object(
            'id', v_user.id,
            'username', v_user.username,
            'fullName', v_user.full_name,
            'role', v_user.role,
            'mitraType', v_user.mitra_type,
            'organizationName', v_user.organization_name,
            'organizationPosition', v_user.organization_position,
            'phone', v_user.phone,
            'address', v_user.address,
            'createdAt', v_user.created_at
        ),
        'token', v_session_token
    );
END;
$$;

-- 4. Hydrate admin profile from an HttpOnly session cookie token
CREATE OR REPLACE FUNCTION public.get_admin_session_profile(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user RECORD;
BEGIN
    IF p_token IS NULL OR length(trim(p_token)) = 0 THEN
        RETURN NULL;
    END IF;

    SELECT u.id, u.username, u.full_name, u.role, u.mitra_type,
           u.organization_name, u.organization_position, u.phone, u.address, u.created_at
    INTO v_user
    FROM public.user_sessions s
    JOIN public.users u ON u.id = s.user_id
    WHERE s.token = p_token
      AND s.expires_at > now()
      AND u.role = 'admin'
      AND u.is_active = true;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    RETURN jsonb_build_object(
        'id', v_user.id,
        'username', v_user.username,
        'fullName', v_user.full_name,
        'role', v_user.role,
        'mitraType', v_user.mitra_type,
        'organizationName', v_user.organization_name,
        'organizationPosition', v_user.organization_position,
        'phone', v_user.phone,
        'address', v_user.address,
        'createdAt', v_user.created_at
    );
END;
$$;
