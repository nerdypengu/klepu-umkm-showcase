import { createServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { UmkmSocialLink } from "@/lib/umkm-data";

export interface SiteSettings {
  siteName: string;
  siteTagline: string;
  villageWebsiteUrl: string;
  adminWhatsapp: string;
  adminEmail: string;
  villageAddress: string;
  footerDescription: string;
  faviconUrl: string;
  socialLinks: UmkmSocialLink[];
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: "Lapak UMKM Klepu",
  siteTagline: "Desa Klepu · Sooko",
  villageWebsiteUrl: "https://klepu-sooko.desa.id/",
  adminWhatsapp: "",
  adminEmail: "",
  villageAddress: "Desa Klepu, Kecamatan Sooko, Kabupaten Ponorogo, Jawa Timur",
  footerDescription:
    "Etalase UMKM dan peluang kemitraan Desa Klepu, Kecamatan Sooko, Kabupaten Ponorogo, Jawa Timur.",
  faviconUrl: "",
  socialLinks: [],
};

// Never throws: site chrome and homepage still render with defaults if table is missing.
export const fetchSiteSettings = createServerFn({ method: "GET" }).handler(
  async (): Promise<SiteSettings> => {
    try {
      const { data, error } = await (supabase.from as unknown as (table: string) => {
        select: (cols: string) => {
          eq: (col: string, val: string) => {
            maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: unknown }>;
          };
        };
      })("site_settings")
        .select(
          "site_name, site_tagline, village_website_url, admin_whatsapp, admin_email, village_address, footer_description, favicon_url, social_links",
        )
        .eq("id", "default")
        .maybeSingle();

      if (error || !data) return DEFAULT_SITE_SETTINGS;

      const rawLinks = Array.isArray(data["social_links"]) ? data["social_links"] : [];
      const socialLinks: UmkmSocialLink[] = rawLinks
        .filter(
          (entry): entry is { platform: string; value: string } =>
            Boolean(entry) &&
            typeof entry === "object" &&
            typeof (entry as Record<string, unknown>)["platform"] === "string" &&
            typeof (entry as Record<string, unknown>)["value"] === "string",
        )
        .map((entry) => ({ platform: entry.platform, value: entry.value }));

      return {
        siteName:
          typeof data["site_name"] === "string" && data["site_name"].trim()
            ? data["site_name"]
            : DEFAULT_SITE_SETTINGS.siteName,
        siteTagline:
          typeof data["site_tagline"] === "string"
            ? data["site_tagline"]
            : DEFAULT_SITE_SETTINGS.siteTagline,
        villageWebsiteUrl:
          typeof data["village_website_url"] === "string" && data["village_website_url"].trim()
            ? data["village_website_url"]
            : DEFAULT_SITE_SETTINGS.villageWebsiteUrl,
        adminWhatsapp: typeof data["admin_whatsapp"] === "string" ? data["admin_whatsapp"] : "",
        adminEmail: typeof data["admin_email"] === "string" ? data["admin_email"] : "",
        villageAddress:
          typeof data["village_address"] === "string" && data["village_address"].trim()
            ? data["village_address"]
            : DEFAULT_SITE_SETTINGS.villageAddress,
        footerDescription:
          typeof data["footer_description"] === "string" && data["footer_description"].trim()
            ? data["footer_description"]
            : DEFAULT_SITE_SETTINGS.footerDescription,
        faviconUrl: typeof data["favicon_url"] === "string" ? data["favicon_url"] : "",
        socialLinks,
      };
    } catch {
      return DEFAULT_SITE_SETTINGS;
    }
  },
);

