import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

interface LocalEnv {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
}

function parseEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};
  const content = fs.readFileSync(filePath, "utf-8");
  const result: Record<string, string> = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    result[key] = value;
  }
  return result;
}

export function loadLocalSupabaseEnv(): LocalEnv {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const parsed = parseEnvFile(envPath);

  const url = parsed["SUPABASE_URL"] || parsed["VITE_SUPABASE_URL"] || "";
  const anonKey = parsed["SUPABASE_PUBLISHABLE_KEY"] || parsed["VITE_SUPABASE_PUBLISHABLE_KEY"] || "";
  const serviceRoleKey = parsed["SUPABASE_SERVICE_ROLE_KEY"] || "";

  if (!url || !anonKey || !serviceRoleKey) {
    throw new Error(
      "Missing .env.local with local Supabase credentials. Start the throwaway DB first with: npm run db:local:up",
    );
  }

  // Hard safety guard: never allow tests to accidentally mutate a hosted/production Supabase project!
  const isLocal = url.startsWith("http://127.0.0.1") || url.startsWith("http://localhost");
  if (!isLocal) {
    throw new Error(
      `Refusing to run integration tests against non-local Supabase URL (${url}). Run 'npm run db:local:up' first.`,
    );
  }

  return { url, anonKey, serviceRoleKey };
}

export function createLocalClients(): {
  anonClient: SupabaseClient<Database>;
  serviceClient: SupabaseClient<Database>;
} {
  const { url, anonKey, serviceRoleKey } = loadLocalSupabaseEnv();

  const anonClient = createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const serviceClient = createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return { anonClient, serviceClient };
}

