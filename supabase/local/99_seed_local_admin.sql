-- ============================================================================
-- LOCAL THROWAWAY DB ONLY: Provision local test admin + sample leads
-- Login at /login with: admin_local / klepu12345
-- ============================================================================

SELECT public.provision_admin_user(
    'admin_local',
    'klepu12345',
    'Admin Lokal Testing',
    '081234567890',
    'Kantor Desa Klepu (Local Docker DB)'
);

-- Seed 1 sample investment interest if table is empty
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.minat LIMIT 1) THEN
        PERFORM set_config('app.bypass_rate_limit', 'on', true);
        INSERT INTO public.minat (
            user_id, umkm_id, full_name, mitra_type, organization_name, email,
            preferred_contacts, investment_type, target_item, nominal_investment,
            notes, contact_phone, status, admin_notes
        ) VALUES (
            NULL,
            'UMKM-KOPI-KREWENG',
            'Budi Santoso (Contoh)',
            'persero',
            'CV Kopi Nusantara',
            'budi@contoh.id',
            ARRAY['whatsapp', 'email']::TEXT[],
            'pengadaan_alat',
            'Mesin sangrai 5kg',
            25000000,
            'Tertarik mendukung pengadaan mesin sangrai dan suplai kopi rutin ke kafe di Madiun.',
            '0812-3456-7890',
            'disetujui',
            'Contoh data testing lokal'
        );
    END IF;
END $$;

-- Seed 1 sample wholesale request if table is empty
DO $$
DECLARE
    v_req_id UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.wholesale_requests LIMIT 1) THEN
        PERFORM set_config('app.bypass_rate_limit', 'on', true);
        INSERT INTO public.wholesale_requests (
            requester_type, full_name, organization_name, phone, email, preferred_contacts, notes, status
        ) VALUES (
            'organisasi',
            'Siti Aminah (Contoh)',
            'Toko Oleh-oleh Barokah',
            '0813-9876-5432',
            'siti@contoh.id',
            ARRAY['whatsapp', 'telepon']::TEXT[],
            'Mohon info ongkir ke Ponorogo kota.',
            'baru'
        )
        RETURNING id INTO v_req_id;

        INSERT INTO public.wholesale_request_items (request_id, umkm_id, product_name, quantity, unit)
        VALUES (v_req_id, 'UMKM-KOPI-KREWENG', 'Kopi Liberika Sangrai Kreweng 200g (Kopi Kreweng Klepu)', 30, 'kemasan');
    END IF;
END $$;

-- Seed 1 sample potential interest if table is empty
DO $$
DECLARE
    v_pot_id UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.potential_interests LIMIT 1) THEN
        SELECT id INTO v_pot_id FROM public.umkm_potentials WHERE slug = 'rempah-rempah' LIMIT 1;
        IF v_pot_id IS NOT NULL THEN
            PERFORM set_config('app.bypass_rate_limit', 'on', true);
            INSERT INTO public.potential_interests (
                potential_id, potential_title, full_name, phone, email, preferred_contacts, notes, status
            ) VALUES (
                v_pot_id,
                'Rempah-rempah Klepu',
                'Hendra Wijaya (Contoh)',
                '0856-1122-3344',
                'hendra@contoh.id',
                ARRAY['telepon', 'email']::TEXT[],
                'Ingin diskusi peluang pengolahan jahe dan kunyit kering kemasan.',
                'baru'
            );
        END IF;
    END IF;
END $$;

