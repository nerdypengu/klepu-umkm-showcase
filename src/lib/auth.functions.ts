import { createServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  role: "admin" | "mitra";
  mitraType: "personal" | "organisasi" | "persero";
  organizationName: string | null;
  organizationPosition: string | null;
  phone: string;
  address: string | null;
  createdAt: string;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const loginUserServerFn = createServerFn({ method: "POST" })
  .validator((data: { username: string; password: string; honeypot?: string }) => data)
  .handler(async ({ data }): Promise<{ success: boolean; user?: UserProfile; error?: string }> => {
    try {
      // Silently reject automated bots that fill the hidden honeypot field.
      if (data.honeypot && data.honeypot.trim().length > 0) {
        await delay(1000);
        return { success: false, error: "Username atau password salah" };
      }

      const { getClientIp, setAdminSessionCookie } = await import("@/lib/admin-session.server");
      const clientIp = getClientIp();

      const { data: result, error } = await supabase.rpc("login_user", {
        p_username: data.username,
        p_password: data.password,
        p_ip: clientIp,
      });

      if (error) {
        await delay(1000);
        return { success: false, error: error.message };
      }

      // login_user reports wrong password / lockout as {error}, not as a database error.
      const res = result as unknown as { error?: string; user?: UserProfile; token?: string };
      if (res.error || !res.user || !res.token) {
        await delay(1000);
        return { success: false, error: res.error || "Login gagal" };
      }

      // Store session token strictly in an HttpOnly cookie — never return it to client JS.
      setAdminSessionCookie(res.token);

      return { success: true, user: res.user };
    } catch (err: unknown) {
      await delay(1000);
      const message = err instanceof Error ? err.message : "Terjadi kesalahan saat login";
      return { success: false, error: message };
    }
  });

export const getCurrentAdminServerFn = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ user: UserProfile | null }> => {
    try {
      const { getAdminSessionToken, clearAdminSessionCookie } = await import("@/lib/admin-session.server");
      const token = getAdminSessionToken();
      if (!token) {
        return { user: null };
      }

      const { data: result, error } = await supabase.rpc("get_admin_session_profile", {
        p_token: token,
      });

      if (error || !result) {
        clearAdminSessionCookie();
        return { user: null };
      }

      return { user: result as unknown as UserProfile };
    } catch {
      return { user: null };
    }
  },
);

export const logoutUserServerFn = createServerFn({ method: "POST" }).handler(
  async (): Promise<{ success: boolean }> => {
    try {
      const { getAdminSessionToken, clearAdminSessionCookie } = await import("@/lib/admin-session.server");
      const token = getAdminSessionToken();
      if (token) {
        await supabase.rpc("logout_user", { p_token: token });
      }
      clearAdminSessionCookie();
      return { success: true };
    } catch {
      return { success: true };
    }
  },
);
