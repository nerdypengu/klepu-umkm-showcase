import { createServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { ContactMethod } from "@/lib/contact-utils";

export interface MinatSubmissionInput {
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
  proposalUrl?: string | null;
  proposalFilename?: string | null;
}

export const submitMinatServerFn = createServerFn({ method: "POST" })
  .validator((data: MinatSubmissionInput) => data)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const { data: result, error } = await supabase.rpc("submit_minat", {
        p_umkm_id: data.umkmId,
        p_full_name: data.fullName,
        p_mitra_type: data.mitraType,
        p_investment_type: data.investmentType,
        p_phone: data.contactPhone,
        p_notes: data.notes,
        p_organization_name: data.organizationName ?? null,
        p_email: data.email ?? null,
        p_target_item: data.targetItem ?? null,
        p_nominal: data.nominalInvestment ?? null,
        p_proposal_url: data.proposalUrl ?? null,
        p_proposal_filename: data.proposalFilename ?? null,
        p_preferred_contacts: data.preferredContacts,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      const idValue =
        result && typeof result === "object" && !Array.isArray(result) ? result["id"] : undefined;

      return typeof idValue === "string" ? { success: true, id: idValue } : { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal mengajukan minat investasi";
      return { success: false, error: message };
    }
  });
