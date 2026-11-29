import { createServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { Umkm } from "@/lib/umkm-data";
import type { ContactMethod } from "@/lib/contact-utils";
import type { SiteSettings } from "@/lib/site-settings.functions";

export interface AdminDashboardStats {
  totalUmkm: number;
  totalMitra: number;
  mitraPersonal: number;
  mitraOrganisasi: number;
  mitraPersero: number;
  totalMinat: number;
  minatMenunggu: number;
  minatDiskusi: number;
  minatDisetujui: number;
  totalNominalInvestasi: number;
}

export interface AdminMinatItem {
  id: string;
  userId: string | null;
  umkmId: string;
  umkmName: string;
  umkmCategory: string;
  mitraUsername: string | null;
  mitraFullName: string;
  mitraType: "personal" | "organisasi" | "persero";
  organizationName: string | null;
  email: string | null;
  preferredContacts: ContactMethod[];
  investmentType: string;
  targetItem: string | null;
  nominalInvestment: number | null;
  notes: string;
  contactPhone: string;
  proposalUrl: string | null;
  proposalFilename: string | null;
  status: "menunggu_konfirmasi" | "dalam_diskusi" | "disetujui" | "ditolak" | "selesai";
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminWholesaleItem {
  id: string;
  requesterType: "personal" | "organisasi";
  fullName: string;
  organizationName: string | null;
  phone: string;
  email: string | null;
  preferredContacts: ContactMethod[];
  notes: string | null;
  status: "baru" | "dihubungi" | "selesai" | "dibatalkan";
  createdAt: string;
  updatedAt: string;
  items: { id: string; umkmId: string | null; productName: string; quantity: number; unit: string }[];
}

export interface AdminPotentialInterestItem {
  id: string;
  potentialId: string | null;
  potentialTitle: string;
  fullName: string;
  phone: string;
  email: string | null;
  preferredContacts: ContactMethod[];
  notes: string | null;
  status: "baru" | "dihubungi" | "selesai" | "dibatalkan";
  createdAt: string;
}

export interface AdminPotentialItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  imageUrl: string | null;
  ideas: string[];
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface AdminPotentialMutationInput {
  id?: string | null;
  slug?: string | null;
  title: string;
  description: string;
  imageUrl?: string | null;
  ideas: string[];
  sortOrder?: number;
  isActive: boolean;
}

export interface AdminPotentialInterestMutationInput {
  potentialId?: string | null;
  potentialTitle: string;
  fullName: string;
  phone: string;
  email?: string | null;
  preferredContacts: ContactMethod[];
  notes?: string | null;
  status: "baru" | "dihubungi" | "selesai" | "dibatalkan";
}

export interface AdminWholesaleMutationInput {
  requesterType: "personal" | "organisasi";
  fullName: string;
  organizationName?: string | null;
  phone: string;
  email?: string | null;
  preferredContacts: ContactMethod[];
  notes?: string | null;
  status: "baru" | "dihubungi" | "selesai" | "dibatalkan";
  items: { umkmId: string; productName: string; quantity: number; unit: string }[];
}

export interface AdminMinatMutationInput {
  umkmId: string;
  fullName: string;
  mitraType: "personal" | "organisasi" | "persero";
  organizationName?: string | null;
  email?: string | null;
  preferredContacts: ContactMethod[];
  investmentType: "modal_kerja" | "pengadaan_alat" | "bagi_hasil" | "kemitraan_distribusi" | "lainnya";
  targetItem?: string | null;
  nominalInvestment?: number | null;
  notes: string;
  contactPhone: string;
  status: "menunggu_konfirmasi" | "dalam_diskusi" | "disetujui" | "ditolak" | "selesai";
  adminNotes?: string | null;
}

const MISSING_SESSION_ERROR = "Sesi admin tidak valid atau telah berakhir. Silakan masuk kembali.";

async function requireAdminCookieToken(): Promise<string | null> {
  const { getAdminSessionToken } = await import("@/lib/admin-session.server");
  const token = getAdminSessionToken();
  return token && token.trim().length > 0 ? token : null;
}

export const getAdminDashboardStatsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: boolean; stats?: AdminDashboardStats; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { data: result, error } = await supabase.rpc("get_admin_dashboard_stats", {
        p_admin_token: adminToken,
      });

      if (error) return { success: false, error: error.message };
      return { success: true, stats: result as unknown as AdminDashboardStats };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memuat statistik admin";
      return { success: false, error: message };
    }
  },
);

export const getAdminMinatListServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: boolean; minats: AdminMinatItem[]; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, minats: [], error: MISSING_SESSION_ERROR };

      const { data: result, error } = await supabase.rpc("get_all_minat", {
        p_admin_token: adminToken,
      });

      if (error) return { success: false, minats: [], error: error.message };
      return { success: true, minats: (result || []) as unknown as AdminMinatItem[] };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memuat daftar minat";
      return { success: false, minats: [], error: message };
    }
  },
);

export const getAdminWholesaleListServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: boolean; requests: AdminWholesaleItem[]; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, requests: [], error: MISSING_SESSION_ERROR };

      const { data: result, error } = await supabase.rpc("get_all_wholesale_requests", {
        p_admin_token: adminToken,
      });

      if (error) return { success: false, requests: [], error: error.message };
      return { success: true, requests: (result || []) as unknown as AdminWholesaleItem[] };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memuat permintaan grosir";
      return { success: false, requests: [], error: message };
    }
  },
);

export const updateWholesaleStatusServerFn = createServerFn({ method: "POST" })
  .validator((data: { requestId: string; status: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { error } = await supabase.rpc("update_wholesale_request_status", {
        p_admin_token: adminToken,
        p_request_id: data.requestId,
        p_status: data.status,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memperbarui status permintaan grosir";
      return { success: false, error: message };
    }
  });

export const adminDeleteWholesaleServerFn = createServerFn({ method: "POST" })
  .validator((data: { requestId: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { error } = await supabase.rpc("admin_delete_wholesale_request", {
        p_admin_token: adminToken,
        p_request_id: data.requestId,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menghapus permintaan grosir";
      return { success: false, error: message };
    }
  });

export const getAdminPotentialInterestsServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: boolean; interests: AdminPotentialInterestItem[]; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, interests: [], error: MISSING_SESSION_ERROR };

      const { data: result, error } = await supabase.rpc("get_all_potential_interests", {
        p_admin_token: adminToken,
      });

      if (error) return { success: false, interests: [], error: error.message };
      return { success: true, interests: (result || []) as unknown as AdminPotentialInterestItem[] };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memuat minat peluang baru";
      return { success: false, interests: [], error: message };
    }
  },
);

export const updatePotentialInterestStatusServerFn = createServerFn({ method: "POST" })
  .validator((data: { interestId: string; status: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { error } = await supabase.rpc("update_potential_interest_status", {
        p_admin_token: adminToken,
        p_interest_id: data.interestId,
        p_status: data.status,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memperbarui status minat peluang";
      return { success: false, error: message };
    }
  });

export const adminDeletePotentialInterestServerFn = createServerFn({ method: "POST" })
  .validator((data: { interestId: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { error } = await supabase.rpc("admin_delete_potential_interest", {
        p_admin_token: adminToken,
        p_interest_id: data.interestId,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menghapus data minat peluang";
      return { success: false, error: message };
    }
  });

export const adminCreatePotentialInterestServerFn = createServerFn({ method: "POST" })
  .validator((data: { interest: AdminPotentialInterestMutationInput }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const p = data.interest;
      const { data: result, error } = await supabase.rpc("admin_create_potential_interest", {
        p_admin_token: adminToken,
        p_full_name: p.fullName,
        p_phone: p.phone,
        p_potential_id: p.potentialId ?? null,
        p_potential_title: p.potentialTitle,
        p_email: p.email ?? null,
        p_notes: p.notes ?? null,
        p_status: p.status,
        p_preferred_contacts: p.preferredContacts,
      });

      if (error) return { success: false, error: error.message };
      const idValue =
        result && typeof result === "object" && !Array.isArray(result) ? result["id"] : undefined;
      return typeof idValue === "string" ? { success: true, id: idValue } : { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal mencatat minat peluang";
      return { success: false, error: message };
    }
  });

export const adminUpdatePotentialInterestServerFn = createServerFn({ method: "POST" })
  .validator((data: { interestId: string; interest: AdminPotentialInterestMutationInput }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const p = data.interest;
      const { error } = await supabase.rpc("admin_update_potential_interest", {
        p_admin_token: adminToken,
        p_interest_id: data.interestId,
        p_full_name: p.fullName,
        p_phone: p.phone,
        p_potential_id: p.potentialId ?? null,
        p_potential_title: p.potentialTitle,
        p_email: p.email ?? null,
        p_notes: p.notes ?? null,
        p_status: p.status,
        p_preferred_contacts: p.preferredContacts,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memperbarui data minat peluang";
      return { success: false, error: message };
    }
  });

export const getAdminPotentialsListServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: boolean; potentials: AdminPotentialItem[]; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, potentials: [], error: MISSING_SESSION_ERROR };

      const { data: result, error } = await supabase.rpc("admin_get_all_potentials", {
        p_admin_token: adminToken,
      });

      if (error) return { success: false, potentials: [], error: error.message };
      return { success: true, potentials: (result || []) as unknown as AdminPotentialItem[] };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memuat daftar peluang desa";
      return { success: false, potentials: [], error: message };
    }
  },
);

export const adminSavePotentialServerFn = createServerFn({ method: "POST" })
  .validator((data: { potential: AdminPotentialMutationInput }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const p = data.potential;
      const { data: result, error } = await supabase.rpc("admin_save_potential", {
        p_admin_token: adminToken,
        p_id: p.id ?? null,
        p_slug: p.slug ?? null,
        p_title: p.title,
        p_description: p.description,
        p_image_url: p.imageUrl ?? null,
        p_ideas: p.ideas,
        p_sort_order: p.sortOrder ?? 0,
        p_is_active: p.isActive,
      });

      if (error) return { success: false, error: error.message };
      const idValue =
        result && typeof result === "object" && !Array.isArray(result) ? result["id"] : undefined;
      return typeof idValue === "string" ? { success: true, id: idValue } : { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menyimpan peluang desa";
      return { success: false, error: message };
    }
  });

export const adminDeletePotentialServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { error } = await supabase.rpc("admin_delete_potential", {
        p_admin_token: adminToken,
        p_id: data.id,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menghapus peluang desa";
      return { success: false, error: message };
    }
  });

export const adminCreateWholesaleServerFn = createServerFn({ method: "POST" })
  .validator((data: { request: AdminWholesaleMutationInput }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const w = data.request;
      const { data: result, error } = await supabase.rpc("admin_create_wholesale_request", {
        p_admin_token: adminToken,
        p_requester_type: w.requesterType,
        p_full_name: w.fullName,
        p_phone: w.phone,
        p_items: w.items as unknown as Json,
        p_organization_name: w.organizationName ?? null,
        p_email: w.email ?? null,
        p_notes: w.notes ?? null,
        p_status: w.status,
        p_preferred_contacts: w.preferredContacts,
      });

      if (error) return { success: false, error: error.message };
      const idValue =
        result && typeof result === "object" && !Array.isArray(result) ? result["id"] : undefined;
      return typeof idValue === "string" ? { success: true, id: idValue } : { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal mencatat pesanan grosir";
      return { success: false, error: message };
    }
  });

export const adminUpdateWholesaleServerFn = createServerFn({ method: "POST" })
  .validator((data: { requestId: string; request: AdminWholesaleMutationInput }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const w = data.request;
      const { error } = await supabase.rpc("admin_update_wholesale_request", {
        p_admin_token: adminToken,
        p_request_id: data.requestId,
        p_requester_type: w.requesterType,
        p_full_name: w.fullName,
        p_phone: w.phone,
        p_items: w.items as unknown as Json,
        p_organization_name: w.organizationName ?? null,
        p_email: w.email ?? null,
        p_notes: w.notes ?? null,
        p_status: w.status,
        p_preferred_contacts: w.preferredContacts,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memperbarui pesanan grosir";
      return { success: false, error: message };
    }
  });

export const adminCreateMinatServerFn = createServerFn({ method: "POST" })
  .validator((data: { minat: AdminMinatMutationInput }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const m = data.minat;
      const { data: result, error } = await supabase.rpc("admin_create_minat", {
        p_admin_token: adminToken,
        p_umkm_id: m.umkmId,
        p_full_name: m.fullName,
        p_mitra_type: m.mitraType,
        p_investment_type: m.investmentType,
        p_phone: m.contactPhone,
        p_notes: m.notes,
        p_organization_name: m.organizationName ?? null,
        p_email: m.email ?? null,
        p_target_item: m.targetItem ?? null,
        p_nominal: m.nominalInvestment ?? null,
        p_status: m.status,
        p_admin_notes: m.adminNotes ?? null,
        p_preferred_contacts: m.preferredContacts,
      });

      if (error) return { success: false, error: error.message };

      const idValue =
        result && typeof result === "object" && !Array.isArray(result) ? result["id"] : undefined;

      return typeof idValue === "string" ? { success: true, id: idValue } : { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal mencatat pengajuan minat";
      return { success: false, error: message };
    }
  });

export const adminUpdateMinatServerFn = createServerFn({ method: "POST" })
  .validator((data: { minatId: string; minat: AdminMinatMutationInput }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const m = data.minat;
      const { error } = await supabase.rpc("admin_update_minat", {
        p_admin_token: adminToken,
        p_minat_id: data.minatId,
        p_umkm_id: m.umkmId,
        p_full_name: m.fullName,
        p_mitra_type: m.mitraType,
        p_investment_type: m.investmentType,
        p_phone: m.contactPhone,
        p_notes: m.notes,
        p_organization_name: m.organizationName ?? null,
        p_email: m.email ?? null,
        p_target_item: m.targetItem ?? null,
        p_nominal: m.nominalInvestment ?? null,
        p_status: m.status,
        p_admin_notes: m.adminNotes ?? null,
        p_preferred_contacts: m.preferredContacts,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memperbarui data minat";
      return { success: false, error: message };
    }
  });

export const adminDeleteMinatServerFn = createServerFn({ method: "POST" })
  .validator((data: { minatId: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { error } = await supabase.rpc("admin_delete_minat", {
        p_admin_token: adminToken,
        p_minat_id: data.minatId,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menghapus data minat";
      return { success: false, error: message };
    }
  });

export const updateMinatStatusServerFn = createServerFn({ method: "POST" })
  .validator((data: { minatId: string; status: string; adminNotes?: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { error } = await supabase.rpc("update_minat_status", {
        p_admin_token: adminToken,
        p_minat_id: data.minatId,
        p_status: data.status,
        p_admin_notes: data.adminNotes ?? null,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal memperbarui status minat";
      return { success: false, error: message };
    }
  });

export const saveUmkmServerFn = createServerFn({ method: "POST" })
  .validator((data: { umkm: Partial<Umkm> }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const u = data.umkm;
      const id = u.id || `UMKM-${Date.now().toString().slice(-6)}`;
      const slug =
        u.slug?.trim() ||
        (u.name || "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");

      const fullData = {
        ...u,
        id,
        slug,
        activeStatus: u.activeStatus || "Aktif",
      };

      const { error } = await supabase.rpc("admin_save_umkm", {
        p_admin_token: adminToken,
        p_id: id,
        p_slug: slug,
        p_data: fullData as unknown as Json,
        p_sort_order: 0,
      });

      if (error) return { success: false, error: error.message };
      return { success: true, id };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menyimpan data UMKM";
      return { success: false, error: message };
    }
  });

export const deleteUmkmServerFn = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const { error } = await supabase.rpc("admin_remove_umkm_record", {
        p_admin_token: adminToken,
        p_id: data.id,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menghapus UMKM";
      return { success: false, error: message };
    }
  });

export const adminSaveSiteSettingsServerFn = createServerFn({ method: "POST" })
  .validator((data: { settings: SiteSettings }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; error?: string }> => {
    try {
      const adminToken = await requireAdminCookieToken();
      if (!adminToken) return { success: false, error: MISSING_SESSION_ERROR };

      const s = data.settings;
      const { error } = await supabase.rpc("admin_save_site_settings", {
        p_admin_token: adminToken,
        p_site_name: s.siteName,
        p_site_tagline: s.siteTagline,
        p_village_website_url: s.villageWebsiteUrl,
        p_admin_whatsapp: s.adminWhatsapp,
        p_admin_email: s.adminEmail,
        p_village_address: s.villageAddress,
        p_footer_description: s.footerDescription,
        p_favicon_url: s.faviconUrl,
        p_social_links: s.socialLinks as unknown as Json,
      });

      if (error) return { success: false, error: error.message };
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal menyimpan pengaturan website";
      return { success: false, error: message };
    }
  });
