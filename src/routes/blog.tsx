import { createFileRoute, Link } from "@tanstack/react-router";
import { listArticles } from "@/lib/articles.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/blog")({
  staticData: { sitemap: true },
  loader: () => listArticles(),
  head: () => pageHead("Journal & Case Studies", "Stories, care notes and behind-the-scenes work from the BEADWITHBLESSO atelier."),
  component: BlogPage,
});

function BlogPage() {
  const articles = Route.useLoaderData();
  return (
    <section className="mx-auto max-w-6xl px-6 py-14">
      <span className="eyebrow">From the atelier</span>
      <h1 className="mt-3 text-5xl text-primary">Journal & Case Studies</h1>
      <p className="mt-5 max-w-2xl text-muted-foreground">Stories about our craft, the pieces we make and the celebrations they accompany.</p>
      {articles.length ? <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{articles.map((article) => <article key={article.id} className="border-b pb-6">{article.cover_image && <img src={article.cover_image} alt="" loading="lazy" className="mb-5 aspect-[4/3] w-full object-cover" />}<h2 className="text-2xl text-primary"><Link to="/blog/$slug" params={{ slug: article.slug }} className="hover:underline">{article.title}</Link></h2>{article.excerpt && <p className="mt-3 text-muted-foreground">{article.excerpt}</p>}</article>)}</div> : <p className="mt-10 border-y py-8 text-muted-foreground">New stories from the atelier are coming soon.</p>}
    </section>
  );
}
