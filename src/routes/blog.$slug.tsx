import { createFileRoute, notFound } from "@tanstack/react-router";
import ReactMarkdown from "react-markdown";
import { getArticle } from "@/lib/articles.functions";

export const Route = createFileRoute("/blog/$slug")({
  staticData: { sitemap: true },
  loader: async ({ params }) => {
    const article = await getArticle({ data: params.slug });
    if (!article) throw notFound();
    return article;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.meta_title || loaderData?.title || "Journal"} — BEADWITHBLESSO` },
      { name: "description", content: loaderData?.meta_description || loaderData?.excerpt || "Stories from the BEADWITHBLESSO atelier." },
      { property: "og:type", content: "article" },
    ],
  }),
  component: ArticlePage,
});

function ArticlePage() {
  const article = Route.useLoaderData();
  return (
    <article className="mx-auto max-w-3xl px-6 py-14">
      <span className="eyebrow">From the atelier</span>
      <h1 className="mt-3 text-5xl text-primary">{article.title}</h1>
      {article.cover_image && <img src={article.cover_image} alt="" className="mt-8 max-h-[560px] w-full object-cover" />}
      {article.excerpt && <p className="mt-8 text-lg text-muted-foreground">{article.excerpt}</p>}
      <div className="prose prose-stone mt-10 max-w-none"><ReactMarkdown>{article.body || ""}</ReactMarkdown></div>
    </article>
  );
}
