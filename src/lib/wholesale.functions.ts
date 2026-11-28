import { createServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { ContactMethod } from "@/lib/contact-utils";

export interface WholesaleItemInput {
  umkmId: string;
  productName: string;
  quantity: number;
  unit: string;
}

export interface WholesaleRequestInput {
  requesterType: "personal" | "organisasi";
  fullName: string;
  organizationName?: string | null;
  phone: string;
  email?: string | null;
  preferredContacts: ContactMethod[];
  notes?: string | null;
  items: WholesaleItemInput[];
}

export const submitWholesaleRequestServerFn = createServerFn({ method: "POST" })
  .validator((data: WholesaleRequestInput) => data)
  .handler(async ({ data }): Promise<{ success: boolean; id?: string; error?: string }> => {
    try {
      const { data: result, error } = await supabase.rpc("submit_wholesale_request", {
        p_requester_type: data.requesterType,
        p_full_name: data.fullName,
        p_phone: data.phone,
        p_items: data.items as unknown as Json,
        p_organization_name: data.organizationName ?? null,
        p_email: data.email ?? null,
        p_notes: data.notes ?? null,
        p_preferred_contacts: data.preferredContacts,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      const idValue =
        result && typeof result === "object" && !Array.isArray(result) ? result["id"] : undefined;

      return typeof idValue === "string" ? { success: true, id: idValue } : { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Gagal mengirim permintaan grosir";
      return { success: false, error: message };
    }
  });
