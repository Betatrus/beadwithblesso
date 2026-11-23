import { createMiddleware } from "@tanstack/react-start";
import { neon } from "./client";

export const attachNeonAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  const { data } = await neon.auth.getSession();
  const token = data.session?.access_token;
  return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
});
