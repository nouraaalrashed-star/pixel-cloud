import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type SupabaseConfig = {
  url: string;
  anonKey: string;
};

let clientPromise: Promise<SupabaseClient> | null = null;

async function loadSupabaseClient(): Promise<SupabaseClient> {
  const response = await fetch(`${import.meta.env.BASE_URL}api/supabase-config`, {
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(
      (body && typeof body.error === "string" && body.error) ||
        "Could not load Supabase configuration.",
    );
  }
  const config = (await response.json()) as Partial<SupabaseConfig>;
  if (!config.url || !config.anonKey) {
    throw new Error("Incomplete Supabase configuration.");
  }
  return createClient(config.url, config.anonKey);
}

export function getSupabaseClient(): Promise<SupabaseClient> {
  if (!clientPromise) {
    clientPromise = loadSupabaseClient().catch((error) => {
      clientPromise = null;
      throw error;
    });
  }
  return clientPromise;
}
