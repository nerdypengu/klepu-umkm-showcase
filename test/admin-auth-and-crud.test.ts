import { afterAll, describe, expect, it } from "vitest";
import { createLocalClients } from "./helpers/local-supabase";

const { anonClient, serviceClient } = createLocalClients();

const TEST_LOCKOUT_IP = "203.0.113.55";
const TEST_OTHER_IP = "203.0.113.56";
const TEST_UPLOAD_IP = "198.51.100.99";

afterAll(async () => {
  await serviceClient.from("login_failures").delete().in("ip_address", [TEST_LOCKOUT_IP, TEST_OTHER_IP]);
  await serviceClient.from("rate_limit_events").delete().eq("key", TEST_UPLOAD_IP);
});

describe("Security Hardening & Revoked RPCs", () => {
  it("blocks anonymous execution of legacy register_mitra", async () => {
    const { error } = await anonClient.rpc("register_mitra", {
      p_username: "hacker_test",
      p_password: "password123",
      p_full_name: "Hacker",
      p_phone: "081200000000",
    });
    expect(error).not.toBeNull();
  });

  it("blocks unauthenticated access to admin RPCs", async () => {
    const fakeToken = "invalid-token-123456";

    const [minatRes, wholesaleRes, potentialRes, statsRes] = await Promise.all([
      anonClient.rpc("get_all_minat", { p_admin_token: fakeToken }),
      anonClient.rpc("get_all_wholesale_requests", { p_admin_token: fakeToken }),
      anonClient.rpc("get_all_potential_interests", { p_admin_token: fakeToken }),
      anonClient.rpc("get_admin_dashboard_stats", { p_admin_token: fakeToken }),
    ]);

    expect(minatRes.error).not.toBeNull();
    expect(wholesaleRes.error).not.toBeNull();
    expect(potentialRes.error).not.toBeNull();
    expect(statsRes.error).not.toBeNull();
  });

  it("enforces IP-scoped 5-attempt login lockout without locking out other IPs", async () => {
    const targetUser = "nonexistent_lockout_probe";
    await serviceClient.from("login_failures").delete().eq("username", targetUser);

    for (let i = 0; i < 5; i++) {
      const { data } = await anonClient.rpc("login_user", {
        p_username: targetUser,
        p_password: "wrongpassword",
        p_ip: TEST_LOCKOUT_IP,
      });
      const res = data as { error?: string };
      expect(res.error).toBe("Username atau password salah");
    }

    // 6th attempt from same IP should be locked out
    const { data: lockedData } = await anonClient.rpc("login_user", {
      p_username: targetUser,
      p_password: "wrongpassword",
      p_ip: TEST_LOCKOUT_IP,
    });
    expect((lockedData as { error?: string }).error).toContain("Terlalu banyak percobaan");

    // Different IP should NOT be locked out by the first IP's failures
    const { data: otherIpData } = await anonClient.rpc("login_user", {
      p_username: targetUser,
      p_password: "wrongpassword",
      p_ip: TEST_OTHER_IP,
    });
    expect((otherIpData as { error?: string }).error).toBe("Username atau password salah");

    await serviceClient.from("login_failures").delete().eq("username", targetUser);
  });

  it("enforces guest proposal upload IP rate limit (5/hour)", async () => {
    await serviceClient.from("rate_limit_events").delete().eq("key", TEST_UPLOAD_IP);

    const callLimitRpc = () =>
      (
        serviceClient.rpc as unknown as (
          fn: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: { message: string } | null }>
      )("check_guest_upload_rate_limit", { p_ip: TEST_UPLOAD_IP });

    for (let i = 0; i < 5; i++) {
      const { data, error } = await callLimitRpc();
      expect(error).toBeNull();
      expect(data).toBe(true);
    }

    // 6th call within 1 hour must be rejected
    const { error: blockedErr } = await callLimitRpc();
    expect(blockedErr).not.toBeNull();
    expect(blockedErr!.message).toContain("Terlalu banyak unggahan");
  });
});

describe("Admin Auth Lifecycle & Full CRUD", () => {
  let adminToken = "";

  it("logs in as local admin and hydrates session profile", async () => {
    const { data, error } = await anonClient.rpc("login_user", {
      p_username: "admin_local",
      p_password: "klepu12345",
      p_ip: "127.0.0.1",
    });

    expect(error).toBeNull();
    const res = data as { user?: { username: string; role: string }; token?: string; error?: string };
    expect(res.error).toBeUndefined();
    expect(res.user?.username).toBe("admin_local");
    expect(res.user?.role).toBe("admin");
    expect(typeof res.token).toBe("string");
    adminToken = res.token!;

    const { data: profile, error: profErr } = await anonClient.rpc("get_admin_session_profile", {
      p_token: adminToken,
    });
    expect(profErr).toBeNull();
    expect((profile as { username?: string } | null)?.username).toBe("admin_local");

    const { data: badProfile } = await anonClient.rpc("get_admin_session_profile", {
      p_token: "definitely-not-a-real-token",
    });
    expect(badProfile).toBeNull();
  });

  it("performs full CRUD on investment proposals (create -> read -> update -> delete)", async () => {
    // CREATE manual WhatsApp contract
    const { data: created, error: createErr } = await anonClient.rpc("admin_create_minat", {
      p_admin_token: adminToken,
      p_umkm_id: "UMKM-KOPI-KREWENG",
      p_full_name: "Kontrak WA Test",
      p_mitra_type: "personal",
      p_investment_type: "pengadaan_alat",
      p_phone: "0812-9999-8888",
      p_email: "wa-contract@test.local",
      p_target_item: "Mesin grinder kopi",
      p_nominal: 12000000,
      p_notes: "Kesepakatan langsung lewat WhatsApp",
      p_status: "disetujui",
      p_admin_notes: "Sudah transfer DP",
      p_preferred_contacts: ["whatsapp", "telepon"],
    });

    expect(createErr).toBeNull();
    const createdId = (created as { id?: string }).id!;
    expect(typeof createdId).toBe("string");

    // READ via get_all_minat
    const { data: allMinat, error: readErr } = await anonClient.rpc("get_all_minat", {
      p_admin_token: adminToken,
    });
    expect(readErr).toBeNull();
    const rows = allMinat as Array<{
      id: string;
      mitraFullName: string;
      nominalInvestment: number;
      preferredContacts: string[];
      status: string;
    }>;
    const found = rows.find((r) => r.id === createdId);
    expect(found).toBeDefined();
    expect(found!.mitraFullName).toBe("Kontrak WA Test");
    expect(found!.nominalInvestment).toBe(12000000);
    expect(found!.preferredContacts).toEqual(["whatsapp", "telepon"]);
    expect(found!.status).toBe("disetujui");

    // UPDATE via admin_update_minat
    const { error: updateErr } = await anonClient.rpc("admin_update_minat", {
      p_admin_token: adminToken,
      p_minat_id: createdId,
      p_umkm_id: "UMKM-KOPI-KREWENG",
      p_full_name: "Kontrak WA Updated",
      p_mitra_type: "personal",
      p_investment_type: "pengadaan_alat",
      p_phone: "0812-9999-8888",
      p_email: "wa-contract@test.local",
      p_target_item: "Mesin grinder kopi",
      p_nominal: 18000000,
      p_notes: "Nilai kontrak disesuaikan",
      p_status: "selesai",
      p_admin_notes: "Lunas",
      p_preferred_contacts: ["whatsapp"],
    });
    expect(updateErr).toBeNull();

    const { data: afterUpdate } = await anonClient.rpc("get_all_minat", { p_admin_token: adminToken });
    const updatedRow = (afterUpdate as typeof rows).find((r) => r.id === createdId);
    expect(updatedRow?.mitraFullName).toBe("Kontrak WA Updated");
    expect(updatedRow?.nominalInvestment).toBe(18000000);
    expect(updatedRow?.status).toBe("selesai");

    // DELETE via admin_delete_minat
    const { error: delErr } = await anonClient.rpc("admin_delete_minat", {
      p_admin_token: adminToken,
      p_minat_id: createdId,
    });
    expect(delErr).toBeNull();

    const { data: afterDelete } = await anonClient.rpc("get_all_minat", { p_admin_token: adminToken });
    expect((afterDelete as typeof rows).find((r) => r.id === createdId)).toBeUndefined();
  });

  it("reads, updates, and deletes wholesale requests & potential interests as admin", async () => {
    // Wholesale read + status update + delete on a fresh test record
    const { data: wsCreated } = await anonClient.rpc("submit_wholesale_request", {
      p_requester_type: "personal",
      p_full_name: "Admin Test Grosir",
      p_phone: "081900040001",
      p_preferred_contacts: ["telepon"],
      p_items: [
        {
          umkmId: "UMKM-KOPI-KREWENG",
          productName: "Kopi Liberika",
          quantity: 10,
          unit: "pack",
        },
      ],
    });
    const wsId = (wsCreated as { id: string }).id;

    const { data: wsList, error: wsReadErr } = await anonClient.rpc("get_all_wholesale_requests", {
      p_admin_token: adminToken,
    });
    expect(wsReadErr).toBeNull();
    const wsRow = (wsList as Array<{ id: string; preferredContacts: string[] }>).find((w) => w.id === wsId);
    expect(wsRow).toBeDefined();
    expect(wsRow!.preferredContacts).toEqual(["telepon"]);

    const { error: wsStatusErr } = await anonClient.rpc("update_wholesale_request_status", {
      p_admin_token: adminToken,
      p_request_id: wsId,
      p_status: "dihubungi",
    });
    expect(wsStatusErr).toBeNull();

    const { error: wsDelErr } = await anonClient.rpc("admin_delete_wholesale_request", {
      p_admin_token: adminToken,
      p_request_id: wsId,
    });
    expect(wsDelErr).toBeNull();

    // Potential interest read + status update + delete on a fresh test record
    const { data: pots } = await anonClient.from("umkm_potentials").select("id").limit(1);
    const { data: piCreated } = await anonClient.rpc("submit_potential_interest", {
      p_potential_id: pots![0]!.id,
      p_full_name: "Admin Test Peluang",
      p_phone: "081900040002",
      p_email: "admin-pi@test.local",
      p_preferred_contacts: ["email"],
    });
    const piId = (piCreated as { id: string }).id;

    const { data: piList, error: piReadErr } = await anonClient.rpc("get_all_potential_interests", {
      p_admin_token: adminToken,
    });
    expect(piReadErr).toBeNull();
    const piRow = (piList as Array<{ id: string; preferredContacts: string[] }>).find((p) => p.id === piId);
    expect(piRow).toBeDefined();
    expect(piRow!.preferredContacts).toEqual(["email"]);

    const { error: piStatusErr } = await anonClient.rpc("update_potential_interest_status", {
      p_admin_token: adminToken,
      p_interest_id: piId,
      p_status: "selesai",
    });
    expect(piStatusErr).toBeNull();

    const { error: piDelErr } = await anonClient.rpc("admin_delete_potential_interest", {
      p_admin_token: adminToken,
      p_interest_id: piId,
    });
    expect(piDelErr).toBeNull();

    // Clean up rate limit events created by those 2 test submissions
    await serviceClient.from("rate_limit_events").delete().in("key", ["081900040001", "081900040002"]);
  });

  it("blocks unauthenticated UMKM writes and performs full Admin UMKM CRUD (create -> edit -> delete)", async () => {
    const testUmkmId = "UMKM-TEST-CRUD";
    const testSlug = "umkm-test-crud";

    const initialPayload = {
      id: testUmkmId,
      slug: testSlug,
      name: "Keripik Pisang Test",
      owner: "Ibu Test",
      category: "Makanan",
      product: "Keripik Pisang Manis 150g",
      summary: "Keripik pisang renyah khas Desa Klepu.",
      image: "/assets/produk.webp",
      imageAlt: "Keripik Pisang Test",
      price: "Rp15.000 / pack",
      investment: "Rp10 juta",
      activeStatus: "Aktif",
      readiness: "Siap berkembang",
      stockInfo: {
        status: "ready",
        statusLabel: "Stok Siap Kirim",
        quantity: 50,
        unit: "pack",
      },
      wholesaleInfo: {
        isAvailable: true,
        minOrder: 10,
        minOrderUnit: "pack",
        pricePerUnit: 12000,
        priceDisplay: "Rp12.000 / pack",
      },
      score: { market: 16, finance: 14, materials: 18, technology: 13, distribution: 15 },
    };

    // 1. Unauthenticated save must fail
    const { error: unauthSaveErr } = await anonClient.rpc("admin_save_umkm", {
      p_admin_token: "invalid-token",
      p_id: testUmkmId,
      p_slug: testSlug,
      p_data: initialPayload,
      p_sort_order: 99,
    });
    expect(unauthSaveErr).not.toBeNull();

    // 2. Authenticated CREATE via admin_save_umkm
    const { error: createErr } = await anonClient.rpc("admin_save_umkm", {
      p_admin_token: adminToken,
      p_id: testUmkmId,
      p_slug: testSlug,
      p_data: initialPayload,
      p_sort_order: 99,
    });
    expect(createErr).toBeNull();

    // Verify publicly readable in public.umkm with stockInfo & wholesaleInfo
    const { data: createdRow, error: readErr } = await anonClient
      .from("umkm")
      .select("id, slug, data")
      .eq("id", testUmkmId)
      .single();
    expect(readErr).toBeNull();
    expect(createdRow?.slug).toBe(testSlug);
    const createdData = createdRow?.data as Record<string, unknown>;
    expect(createdData["name"]).toBe("Keripik Pisang Test");
    expect((createdData["stockInfo"] as Record<string, unknown>)["quantity"]).toBe(50);
    expect((createdData["wholesaleInfo"] as Record<string, unknown>)["pricePerUnit"]).toBe(12000);

    // 3. Authenticated EDIT via admin_save_umkm
    const updatedPayload = {
      ...initialPayload,
      name: "Keripik Pisang Test (Edited)",
      stockInfo: { ...initialPayload.stockInfo, quantity: 25 },
      wholesaleInfo: { ...initialPayload.wholesaleInfo, pricePerUnit: 11000 },
    };
    const { error: editErr } = await anonClient.rpc("admin_save_umkm", {
      p_admin_token: adminToken,
      p_id: testUmkmId,
      p_slug: testSlug,
      p_data: updatedPayload,
      p_sort_order: 99,
    });
    expect(editErr).toBeNull();

    const { data: editedRow } = await anonClient.from("umkm").select("data").eq("id", testUmkmId).single();
    const editedData = editedRow?.data as Record<string, unknown>;
    expect(editedData["name"]).toBe("Keripik Pisang Test (Edited)");
    expect((editedData["stockInfo"] as Record<string, unknown>)["quantity"]).toBe(25);
    expect((editedData["wholesaleInfo"] as Record<string, unknown>)["pricePerUnit"]).toBe(11000);

    // 4. Unauthenticated DELETE must fail
    const { error: unauthDelErr } = await anonClient.rpc("admin_remove_umkm_record", {
      p_admin_token: "invalid-token",
      p_id: testUmkmId,
    });
    expect(unauthDelErr).not.toBeNull();

    // 5. Authenticated soft-delete via admin_remove_umkm_record sets activeStatus = "Dihapus"
    const { error: delErr } = await anonClient.rpc("admin_remove_umkm_record", {
      p_admin_token: adminToken,
      p_id: testUmkmId,
    });
    expect(delErr).toBeNull();

    const { data: afterDel } = await anonClient.from("umkm").select("data").eq("id", testUmkmId).single();
    expect((afterDel?.data as Record<string, unknown>)["activeStatus"]).toBe("Dihapus");

    // Hard-clean test UMKM row from throwaway DB
    await serviceClient.from("umkm").delete().eq("id", testUmkmId);
  });

  it("supports admin_save_umkm persistence for extraProducts and detail-parity fields", async () => {
    const uniqueSuffix = Date.now().toString();
    const testUmkmId = `UMKM-PARITY-${uniqueSuffix}`;
    const testSlug = `umkm-parity-${uniqueSuffix}`;

    const fullPayload = {
      id: testUmkmId,
      slug: testSlug,
      name: "Kopi Klepu Test",
      owner: "Pak Ahmad",
      category: "Kopi",
      product: "Kopi Bubuk Liberika 200g",
      summary: "Ringkasan uji lengkap untuk semua field detail.",
      activeStatus: "Aktif",
      readiness: "Siap berkembang",
      investment: "Rp10 Juta",
      investmentUse: ["Mesin roasting"],
      market: "Toko oleh-oleh Ponorogo",
      marketNote: "Pasar ekspor rintisan",
      opportunityContext: "Permintaan kopi desa meningkat tiap tahun.",
      opportunities: [{ title: "Kemas ulang", summary: "Varian 100g & 250g" }],
      risks: ["Cuaca panen"],
      mitigations: ["Gudang kedap udara"],
      prerequisites: ["Izin P-IRT aktif", "Kemasan berstandar pangan"],
      potentials: ["Ekspansi kafe kota", "Suplai hotel"],
      gaps: ["Belum ada mesin grinder industri"],
      facts: [{ label: "Berdiri sejak", value: "2020" }],
      operations: [{ label: "Kapasitas", value: "50 kg/bulan" }],
      roles: [
        { label: "Peran Pengelola", value: "Produksi & sangrai harian" },
        { label: "Peran Mitra", value: "Pemasaran & distribusi" },
      ],
      priorityRank: 2,
      priorityTotal: 6,
      prioritySummary: "Prioritas tinggi karena bahan baku lokal melimpah.",
      score: { market: 18, finance: 16, materials: 19, technology: 15, distribution: 17 },
      wholesaleInfo: {
        isAvailable: true,
        minOrder: 10,
        minOrderUnit: "bungkus",
        pricePerUnit: 15000,
        priceDisplay: "Rp15.000 / bungkus",
        tiers: [{ minQty: 50, price: 13000, label: "Reseller 50+" }],
        packagingOptions: ["Pouch Ziplock"],
        notes: "Kirim tiap hari Senin & Kamis.",
      },
      extraProducts: [
        {
          id: `ep-${uniqueSuffix}-1`,
          name: "Biji Kopi Sangrai Utuh 500g",
          description: "Roasted bean siap giling untuk kafe.",
          price: "Rp55.000",
          unit: "bungkus",
          stockStatus: "ready",
          stockQuantity: 30,
          wholesalePrice: "Rp48.000",
          wholesaleMinOrder: "Minimal 5 bungkus",
        },
      ],
      socialLinks: [
        { platform: "Instagram", value: "@kopikrewengklepu" },
        { platform: "Shopee", value: "https://shopee.co.id/kopikreweng" },
      ],
    };

    const { error: saveErr } = await anonClient.rpc("admin_save_umkm", {
      p_admin_token: adminToken,
      p_id: testUmkmId,
      p_slug: testSlug,
      p_data: fullPayload,
      p_sort_order: 100,
    });
    expect(saveErr).toBeNull();

    const { data: row, error: fetchErr } = await anonClient
      .from("umkm")
      .select("data")
      .eq("id", testUmkmId)
      .single();
    expect(fetchErr).toBeNull();
    const saved = row?.data as Record<string, unknown>;
    expect(saved["opportunityContext"]).toBe("Permintaan kopi desa meningkat tiap tahun.");
    expect(saved["prerequisites"]).toEqual(["Izin P-IRT aktif", "Kemasan berstandar pangan"]);
    expect(saved["potentials"]).toEqual(["Ekspansi kafe kota", "Suplai hotel"]);
    expect(saved["gaps"]).toEqual(["Belum ada mesin grinder industri"]);
    expect(typeof saved["priorityRank"]).toBe("number");
    expect(Number(saved["priorityTotal"])).toBeGreaterThanOrEqual(1);
    expect(saved["prioritySummary"]).toBe("Prioritas tinggi karena bahan baku lokal melimpah.");

    const savedWholesale = saved["wholesaleInfo"] as Record<string, unknown>;
    expect(savedWholesale["notes"]).toBe("Kirim tiap hari Senin & Kamis.");
    expect(Array.isArray(savedWholesale["tiers"])).toBe(true);

    const savedExtras = saved["extraProducts"] as Array<Record<string, unknown>>;
    expect(savedExtras).toHaveLength(1);
    expect(savedExtras[0]?.["name"]).toBe("Biji Kopi Sangrai Utuh 500g");
    expect(savedExtras[0]?.["wholesalePrice"]).toBe("Rp48.000");

    const savedSocials = saved["socialLinks"] as Array<Record<string, unknown>>;
    expect(savedSocials).toHaveLength(2);
    expect(savedSocials[0]?.["platform"]).toBe("Instagram");
    expect(savedSocials[0]?.["value"]).toBe("@kopikrewengklepu");

    await anonClient.rpc("admin_remove_umkm_record", { p_admin_token: adminToken, p_id: testUmkmId });
    await serviceClient.from("umkm").delete().eq("id", testUmkmId);
  });

  it("supports admin CRUD for umkm_potentials (create, list, update, delete) with auth guard", async () => {
    const uniqueSuffix = Date.now().toString();
    const { error: unauthErr } = await anonClient.rpc("admin_save_potential", {
      p_admin_token: "invalid-token",
      p_id: null,
      p_slug: null,
      p_title: "Unauthorized Potential",
      p_description: "Should fail",
      p_image_url: null,
      p_ideas: ["Ide 1"],
      p_sort_order: 1,
      p_is_active: true,
    });
    expect(unauthErr).not.toBeNull();

    const { data: created, error: createErr } = await anonClient.rpc("admin_save_potential", {
      p_admin_token: adminToken,
      p_id: null,
      p_slug: `peluang-test-${uniqueSuffix}`,
      p_title: `Budidaya Madu Test ${uniqueSuffix}`,
      p_description: "Potensi madu klanceng pekarangan warga Desa Klepu.",
      p_image_url: null,
      p_ideas: ["Madu Botol 250ml", "Propolis Tetes"],
      p_sort_order: 5,
      p_is_active: true,
    });
    expect(createErr).toBeNull();
    const createdId = (created as Record<string, unknown>)?.["id"] as string;
    expect(createdId).toBeTruthy();

    const { data: allPotentials, error: listErr } = await anonClient.rpc("admin_get_all_potentials", {
      p_admin_token: adminToken,
    });
    expect(listErr).toBeNull();
    const listArr = allPotentials as Array<Record<string, unknown>>;
    expect(listArr.some((item) => item["id"] === createdId)).toBe(true);

    const { error: updateErr } = await anonClient.rpc("admin_save_potential", {
      p_admin_token: adminToken,
      p_id: createdId,
      p_slug: `peluang-test-${uniqueSuffix}`,
      p_title: `Budidaya Madu Test Updated ${uniqueSuffix}`,
      p_description: "Deskripsi diperbarui oleh admin.",
      p_image_url: null,
      p_ideas: ["Madu Botol 500ml"],
      p_sort_order: 2,
      p_is_active: false,
    });
    expect(updateErr).toBeNull();

    const { data: afterUpdate } = await anonClient.rpc("admin_get_all_potentials", {
      p_admin_token: adminToken,
    });
    const updatedRow = (afterUpdate as Array<Record<string, unknown>>).find((p) => p["id"] === createdId);
    expect(updatedRow?.["title"]).toBe(`Budidaya Madu Test Updated ${uniqueSuffix}`);
    expect(updatedRow?.["isActive"]).toBe(false);

    const { error: delErr } = await anonClient.rpc("admin_delete_potential", {
      p_admin_token: adminToken,
      p_id: createdId,
    });
    expect(delErr).toBeNull();
  });

  it("supports admin manual create, update, and delete on potential_interests", async () => {
    const { data: created, error: createErr } = await anonClient.rpc("admin_create_potential_interest", {
      p_admin_token: adminToken,
      p_full_name: "Bu Sari Admin Entry",
      p_phone: "081234567890",
      p_potential_id: null,
      p_potential_title: "Wisata Petik Kopi",
      p_email: "sari@example.com",
      p_notes: "Datang langsung ke balai desa",
      p_status: "baru",
      p_preferred_contacts: ["whatsapp", "phone"],
    });
    expect(createErr).toBeNull();
    const interestId = (created as Record<string, unknown>)?.["id"] as string;
    expect(interestId).toBeTruthy();

    const { error: updateErr } = await anonClient.rpc("admin_update_potential_interest", {
      p_admin_token: adminToken,
      p_interest_id: interestId,
      p_full_name: "Bu Sari Admin Entry (Updated)",
      p_phone: "081234567899",
      p_potential_id: null,
      p_potential_title: "Wisata Petik Kopi & Edukasi",
      p_email: null,
      p_notes: "Siap mulai bulan depan",
      p_status: "dihubungi",
      p_preferred_contacts: ["whatsapp"],
    });
    expect(updateErr).toBeNull();

    const { data: allInterests } = await anonClient.rpc("get_all_potential_interests", {
      p_admin_token: adminToken,
    });
    const row = (allInterests as Array<Record<string, unknown>>).find((i) => i["id"] === interestId);
    expect(row?.["fullName"]).toBe("Bu Sari Admin Entry (Updated)");
    expect(row?.["status"]).toBe("dihubungi");

    const { error: delErr } = await anonClient.rpc("admin_delete_potential_interest", {
      p_admin_token: adminToken,
      p_interest_id: interestId,
    });
    expect(delErr).toBeNull();
  });

  it("supports admin manual create, update (with multiple items), and delete on wholesale_requests", async () => {
    const { data: created, error: createErr } = await anonClient.rpc("admin_create_wholesale_request", {
      p_admin_token: adminToken,
      p_requester_type: "organisasi",
      p_full_name: "Pak Joko Grosir",
      p_phone: "081355556666",
      p_items: [
        { umkmId: "UMKM-002", productName: "Kopi Kreweng 200g (Kopi Kreweng)", quantity: 20, unit: "pcs" },
      ],
      p_organization_name: "Toko Oleh-oleh Jaya",
      p_email: null,
      p_notes: "Order manual via WA",
      p_status: "baru",
      p_preferred_contacts: ["whatsapp"],
    });
    expect(createErr).toBeNull();
    const reqId = (created as Record<string, unknown>)?.["id"] as string;
    expect(reqId).toBeTruthy();

    const { error: updateErr } = await anonClient.rpc("admin_update_wholesale_request", {
      p_admin_token: adminToken,
      p_request_id: reqId,
      p_requester_type: "organisasi",
      p_full_name: "Pak Joko Grosir",
      p_phone: "081355556666",
      p_items: [
        { umkmId: "UMKM-002", productName: "Kopi Kreweng 200g (Kopi Kreweng)", quantity: 25, unit: "pcs" },
        { umkmId: "UMKM-002", productName: "Biji Kopi Sangrai (Kopi Kreweng)", quantity: 10, unit: "kg" },
      ],
      p_organization_name: "Toko Oleh-oleh Jaya Sentosa",
      p_email: "joko@example.com",
      p_notes: "Ditambah 10kg biji sangrai",
      p_status: "dihubungi",
      p_preferred_contacts: ["whatsapp", "email"],
    });
    expect(updateErr).toBeNull();

    const { data: allWholesales } = await anonClient.rpc("get_all_wholesale_requests", {
      p_admin_token: adminToken,
    });
    const row = (allWholesales as Array<Record<string, unknown>>).find((w) => w["id"] === reqId);
    expect(row?.["status"]).toBe("dihubungi");
    expect(row?.["organizationName"]).toBe("Toko Oleh-oleh Jaya Sentosa");
    expect((row?.["items"] as Array<unknown>)?.length).toBe(2);

    const { error: delErr } = await anonClient.rpc("admin_delete_wholesale_request", {
      p_admin_token: adminToken,
      p_request_id: reqId,
    });
    expect(delErr).toBeNull();
  });

  it("supports admin_save_site_settings with auth guard and public read", async () => {
    const { error: unauthErr } = await anonClient.rpc("admin_save_site_settings", {
      p_admin_token: "invalid-token",
      p_site_name: "Blocked",
      p_site_tagline: "Blocked",
      p_village_website_url: "https://klepu-sooko.desa.id/",
    });
    expect(unauthErr).not.toBeNull();

    const { error: saveErr } = await anonClient.rpc("admin_save_site_settings", {
      p_admin_token: adminToken,
      p_site_name: "Lapak UMKM Klepu Test",
      p_site_tagline: "Desa Klepu · Sooko",
      p_village_website_url: "https://klepu-sooko.desa.id/",
      p_admin_whatsapp: "0812-0000-1111",
      p_admin_email: "admin@klepu.id",
      p_village_address: "Balai Desa Klepu",
      p_footer_description: "Deskripsi uji footer.",
      p_favicon_url: "https://example.com/custom-icon.png",
      p_social_links: [{ platform: "Instagram", value: "@lapakklepu" }],
    });
    expect(saveErr).toBeNull();

    const { data: settingsRow, error: readErr } = await (anonClient.from as unknown as (t: string) => {
      select: (c: string) => { eq: (k: string, v: string) => { single: () => Promise<{ data: Record<string, unknown> | null; error: unknown }> } };
    })("site_settings")
      .select("site_name, admin_whatsapp, favicon_url, social_links")
      .eq("id", "default")
      .single();
    expect(readErr).toBeNull();
    expect(settingsRow?.["site_name"]).toBe("Lapak UMKM Klepu Test");
    expect(settingsRow?.["admin_whatsapp"]).toBe("0812-0000-1111");
    expect(settingsRow?.["favicon_url"]).toBe("https://example.com/custom-icon.png");

    // Restore default seed values
    await anonClient.rpc("admin_save_site_settings", {
      p_admin_token: adminToken,
      p_site_name: "Lapak UMKM Klepu",
      p_site_tagline: "Desa Klepu · Sooko",
      p_village_website_url: "https://klepu-sooko.desa.id/",
      p_admin_whatsapp: "",
      p_admin_email: "",
      p_village_address: "Desa Klepu, Kecamatan Sooko, Kabupaten Ponorogo, Jawa Timur",
      p_footer_description:
        "Etalase UMKM dan peluang kemitraan Desa Klepu, Kecamatan Sooko, Kabupaten Ponorogo, Jawa Timur.",
      p_favicon_url: "",
      p_social_links: [],
    });
  });

  it("revokes session token cleanly on logout", async () => {
    const { error: logoutErr } = await anonClient.rpc("logout_user", { p_token: adminToken });
    expect(logoutErr).toBeNull();

    const { data: profileAfterLogout } = await anonClient.rpc("get_admin_session_profile", {
      p_token: adminToken,
    });
    expect(profileAfterLogout).toBeNull();

    const { error: blockedAfterLogout } = await anonClient.rpc("get_all_minat", {
      p_admin_token: adminToken,
    });
    expect(blockedAfterLogout).not.toBeNull();
  });
});

