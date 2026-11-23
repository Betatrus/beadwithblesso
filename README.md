# BEADWITHBLESSO

## Current release status
The homepage includes customer reviews and a contact footer; Contact Us and Explore links are white for clear contrast. Public pages include the About page, editorial catalog, Bridal and Bridesmaids Bouquet, custom quote, journal and contact information. Storefront prices are fixed by market; current sample prices require owner approval. Original ornate logo artwork has not been supplied, so the existing wordmark remains. Checkout clearly displays the formatted total and return-to-shopping link; order placement remains disabled until verified payment is configured.

The private atelier now has product and colour editors, fixed price inputs, stock/production controls, order opening/completion, SLA warnings, customer history, reports, Markdown article publishing, shipping settings, staff role assignment and expiring bearer-token quote links. The latter are quote pages, not active payment links. Admin operations require an explicitly provisioned administrator; no auth account currently exists, so authenticated end-to-end verification is outstanding.

Card payments remain disabled until Paystack initialization, benchmark FX, signed webhooks and server-side transaction verification are implemented and tested. Database payment/inventory foundations alone do not constitute an active payment integration.

## Admin provisioning
There is no public admin signup or automatic first-user elevation. An owner must provision an authentication account and explicitly assign its admin role through Lovable Cloud. Do not grant permissions through user-editable metadata. The management screens are implemented, but signed-in end-to-end verification is pending because no admin account exists.

## Launch prerequisites
- Official WhatsApp is +234 913 843 0288; email is beadwithblesso@gmail.com. Supply the original logo artwork and Google review URL. Instagram/Facebook links retain the existing assumed handles and need owner confirmation.
- Enter owner-approved market prices, stock quantities, shipping fees and transit estimates. Newly mapped prices are intentionally not inferred from FX.
- Paystack connection was declined during this update. No live initialization or webhook implementation is claimed. Connect Paystack through a custom REST connector (https://api.paystack.co, bearer authentication); configure its separate webhook signing secret securely. Implement and validate `/api/public/paystack-webhook` before moving to live. Verify HMAC-SHA512 over the raw request body and independently verify success, reference, exact kobo amount and NGN currency before the service-role-only `finalize_payment` call. Duplicate callbacks must not create a second order or stock deduction.
- Choose and configure a benchmark FX source; reject unavailable or stale conversions instead of using invented rates.
- Publish and test the full guest payment journey before accepting customers.

## Hosting and DNS
The current application uses TanStack Start with a Worker-oriented hosting adapter. Vercel deployment requires a compatible adapter/runtime configuration and is not a drop-in deployment of the current setup. Never put private keys in VITE-prefixed settings.

For a Hostinger-managed domain, connect the domain in Lovable and apply the exact DNS records that connection provides. Do not invent an A record or target.

## Search setup
A router-derived `/sitemap.xml` includes public pages, active products and published articles via paginated public reads; errors return 503 rather than partial XML. `/llms.txt` and `/llms-full.txt` describe public content only. Admin, cart, checkout and invoices are excluded. Submit https://bead-and-blush-boutique.lovable.app/sitemap.xml in Google Search Console after publishing and verifying the live response. Static entries omit lastmod; article entries use their saved content-update timestamp.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS
