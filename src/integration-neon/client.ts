import { createClient, SupabaseAuthAdapter } from "@neondatabase/neon-js";
import type { Database } from "./types";

function publicEnv(name: "VITE_NEON_AUTH_URL" | "VITE_NEON_DATA_API_URL", serverName: "NEON_AUTH_BASE_URL" | "NEON_DATA_API_URL") {
  const buildValue = import.meta.env[name];
  const runtimeValue = typeof process === "undefined" ? undefined : process.env[serverName];
  return buildValue || runtimeValue || "";
}

function createNeonClient() {
  const authUrl = publicEnv("VITE_NEON_AUTH_URL", "NEON_AUTH_BASE_URL");
  const dataApiUrl = publicEnv("VITE_NEON_DATA_API_URL", "NEON_DATA_API_URL");
  if (!authUrl || !dataApiUrl) {
    throw new Error("Missing Neon Auth or Data API URL. Configure VITE_NEON_AUTH_URL and VITE_NEON_DATA_API_URL for this environment.");
  }
  return createClient<Database>({
    auth: { adapter: SupabaseAuthAdapter(), url: authUrl, allowAnonymous: true },
    dataApi: { url: dataApiUrl },
  });
}

let instance: ReturnType<typeof createNeonClient> | undefined;
export const neon = new Proxy({} as ReturnType<typeof createNeonClient>, {
  get(_target, property, receiver) {
    if (!instance) instance = createNeonClient();
    return Reflect.get(instance, property, receiver);
  },
});
