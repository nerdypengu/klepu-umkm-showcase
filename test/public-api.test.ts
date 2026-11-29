import { afterAll, describe, expect, it } from "vitest";
import { createLocalClients } from "./helpers/local-supabase";

const { anonClient, serviceClient } = createLocalClients();

const createdMinatIds: string[] = [];
const createdWholesaleIds: string[] = [];
const createdPotentialInterestIds: string[] = [];
const testPhonesUsed: string[] = [];

afterAll(async () => {
  if (createdMinatIds.length > 0) {
    await serviceClient.from("minat").delete().in("id", createdMinatIds);
  }
  if (createdWholesaleIds.length > 0) {
    await serviceClient.from("wholesale_requests").delete().in("id", createdWholesaleIds);
  }
  if (createdPotentialInterestIds.length > 0) {
    await serviceClient.from("potential_interests").delete().in("id", createdPotentialInterestIds);
  }
  if (testPhonesUsed.length > 0) {
    await serviceClient.from("rate_limit_events").delete().in("key", testPhonesUsed);
  }
});

describe("Public Catalog & Row-Level Security (RLS)", () => {
  it("allows anonymous visitors to read public umkm and umkm_potentials", async () => {
    const { data: umkms, error: umkmErr } = await anonClient.from("umkm").select("id, slug");
    expect(umkmErr).toBeNull();
    expect(umkms).toBeTruthy();
    expect(umkms!.length).toBeGreaterThan(0);

    const { data: potentials, error: potErr } = await anonClient.from("umkm_potentials").select("id, slug, title");
    expect(potErr).toBeNull();
    expect(potentials).toBeTruthy();
    expect(potentials!.length).toBeGreaterThan(0);
  });

  it("blocks anonymous direct reads of private tables (users, user_sessions, minat, wholesale_requests, potential_interests)", async () => {
    const privateTables = [
      "users",
      "user_sessions",
      "minat",
      "wholesale_requests",
      "potential_interests",
      "login_failures",
    ] as const;

    for (const table of privateTables) {
      const { data, error } = await anonClient.from(table).select("*").limit(5);
      // With RLS enabled and no SELECT policy for anon, PostgREST returns either empty array [] or permission error.
      if (!error) {
        expect(data).toEqual([]);
      }
    }
  });
});

describe("Public Guest Forms (Minat, Wholesale, Potential Interest)", () => {
  it("submits a guest investment interest with multi-select preferred_contacts", async () => {
    const phone = "081900010001";
    testPhonesUsed.push(phone);

    const { data, error } = await anonClient.rpc("submit_minat", {
      p_umkm_id: "UMKM-KOPI-KREWENG",
      p_full_name: "Test Investor Tamu",
      p_mitra_type: "persero",
      p_organization_name: "PT Uji Coba",
      p_email: "investor@test.local",
      p_investment_type: "modal_kerja",
      p_phone: phone,
      p_notes: "Tertarik kerjasama pengadaan bahan baku kopi liberika.",
      p_target_item: "Stok green bean",
      p_nominal: 15000000,
      p_preferred_contacts: ["whatsapp", "email"],
    });

    expect(error).toBeNull();
    const res = data as { success?: boolean; id?: string };
    expect(res.success).toBe(true);
    expect(typeof res.id).toBe("string");
    if (res.id) createdMinatIds.push(res.id);
  });

  it("rejects guest minat when email is selected in preferred_contacts but email is missing", async () => {
    const { error } = await anonClient.rpc("submit_minat", {
      p_umkm_id: "UMKM-KOPI-KREWENG",
      p_full_name: "Test Tanpa Email",
      p_mitra_type: "personal",
      p_investment_type: "modal_kerja",
      p_phone: "081900010002",
      p_notes: "Catatan uji coba",
      p_email: null,
      p_preferred_contacts: ["email"],
    });

    expect(error).not.toBeNull();
    expect(error!.message.toLowerCase()).toContain("email");
  });

  it("rejects guest minat with untrusted external proposal URL", async () => {
    const { error } = await anonClient.rpc("submit_minat", {
      p_umkm_id: "UMKM-KOPI-KREWENG",
      p_full_name: "Test Bad Proposal URL",
      p_mitra_type: "personal",
      p_investment_type: "modal_kerja",
      p_phone: "081900010003",
      p_notes: "Catatan uji coba",
      p_proposal_url: "https://evil.example.com/malware.pdf",
      p_preferred_contacts: ["whatsapp"],
    });

    expect(error).not.toBeNull();
    expect(error!.message.toLowerCase()).toContain("proposal");
  });

  it("submits a guest wholesale request with preferred_contacts and multiple items", async () => {
    const phone = "081900020001";
    testPhonesUsed.push(phone);

    const { data, error } = await anonClient.rpc("submit_wholesale_request", {
      p_requester_type: "organisasi",
      p_full_name: "Test Pembeli Grosir",
      p_organization_name: "Toko Oleh-oleh Test",
      p_phone: phone,
      p_email: "grosir@test.local",
      p_notes: "Kirim ke Ponorogo",
      p_preferred_contacts: ["whatsapp", "telepon", "email"],
      p_items: [
        {
          umkmId: "UMKM-KOPI-KREWENG",
          productName: "Kopi Liberika Sangrai Kreweng 200g (Kopi Kreweng Klepu)",
          quantity: 25,
          unit: "kemasan",
        },
      ],
    });

    expect(error).toBeNull();
    const res = data as { success?: boolean; id?: string };
    expect(res.success).toBe(true);
    expect(typeof res.id).toBe("string");
    if (res.id) createdWholesaleIds.push(res.id);
  });

  it("rejects wholesale request with empty product items", async () => {
    const { error } = await anonClient.rpc("submit_wholesale_request", {
      p_requester_type: "personal",
      p_full_name: "Test Kosong",
      p_phone: "081900020002",
      p_items: [],
      p_preferred_contacts: ["whatsapp"],
    });

    expect(error).not.toBeNull();
  });

  it("submits a guest potential interest with preferred_contacts", async () => {
    const { data: potentials } = await anonClient.from("umkm_potentials").select("id").limit(1);
    const potentialId = potentials?.[0]?.id;
    expect(potentialId).toBeTruthy();

    const phone = "081900030001";
    testPhonesUsed.push(phone);

    const { data, error } = await anonClient.rpc("submit_potential_interest", {
      p_potential_id: potentialId!,
      p_full_name: "Test Peminat Peluang",
      p_phone: phone,
      p_email: "peluang@test.local",
      p_notes: "Ingin merintis usaha rempah kemasan.",
      p_preferred_contacts: ["telepon", "email"],
    });

    expect(error).toBeNull();
    const res = data as { success?: boolean; id?: string };
    expect(res.success).toBe(true);
    expect(typeof res.id).toBe("string");
    if (res.id) createdPotentialInterestIds.push(res.id);
  });
});

