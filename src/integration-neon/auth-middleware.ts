import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient, SupabaseAuthAdapter } from "@neondatabase/neon-js";
import type { Database } from "./types";

export const requireNeonAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const authUrl = process.env.NEON_AUTH_BASE_URL;
  const dataApiUrl = process.env.NEON_DATA_API_URL;
  if (!authUrl || !dataApiUrl) throw new Error("Neon Auth and Data API are not configured for this environment.");
  const request = getRequest();
  const authorization = request?.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token || token.split(".").length !== 3) throw new Error("Unauthorized");

  const client = createClient<Database>({
    auth: { adapter: SupabaseAuthAdapter(), url: authUrl, allowAnonymous: true },
    dataApi: {
      url: dataApiUrl,
      options: { global: { headers: { Authorization: `Bearer ${token}` } } },
    },
  });
  const { data, error } = await client.auth.getClaims(token);
  if (error || !data?.claims?.sub) throw new Error("Unauthorized");
  return next({ context: { neon: client, userId: data.claims.sub, claims: data.claims } });
});
