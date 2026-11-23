import { createServerFn } from "@tanstack/react-start";
import { neon } from "@/integration-neon/client";
import { z } from "zod";

export const listArticles = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await neon.from("articles").select("id,title,slug,excerpt,cover_image").eq("published", true).order("created_at", { ascending: false });
  if (error) throw new Error("Journal unavailable");
  return data;
});

export const getArticle = createServerFn({ method: "GET" }).inputValidator((value: string) => z.string().regex(/^[a-z0-9-]+$/).max(200).parse(value)).handler(async ({ data: slug }) => {
  const { data, error } = await neon.from("articles").select("title,slug,body,cover_image,excerpt,meta_title,meta_description").eq("published", true).eq("slug", slug).maybeSingle();
  if (error) throw new Error("Journal unavailable");
  return data;
});
