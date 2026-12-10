import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { StoreProvider } from "@/lib/store";
import { SiteLayout } from "@/components/site/Layout";
import { Toaster } from "@/components/ui/sonner";
import "@/styles.css";

function RootDocument() {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <StoreProvider>
          <SiteLayout>
            <Outlet />
          </SiteLayout>
          <Toaster />
        </StoreProvider>
        <Scripts />
      </body>
    </html>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#FAF8F5" },
    ],
  }),
  component: RootDocument,
});
