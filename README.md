# BEADWITHBLESSO

A TanStack Start storefront and private atelier dashboard for handmade beaded accessories, bags, bralet and bridal pieces. The three product categories live under Shop. Admin access is private at `/admin`.

## Development

Requirements: Node.js and npm.

```sh
npm install
npm run dev
```

Copy `.env.example` to a local environment file and configure values from the provider dashboards. Never commit local environment files or credentials. Private values must not use the `VITE_` prefix.

## Backend and order flow

Neon is the target for PostgreSQL, authentication, public data access, quote reference storage and the scheduled stock/email worker. `neon/migrations/0001_neon_backend.sql` is the Neon baseline; apply it only to the intended Neon development branch after reviewing it. Historical Drizzle migrations are not a Neon deployment script.

The admin order lifecycle is: payment-verified order received as `pending`; staff accepts it to move it to `processing`; once the order is ready for dispatch, staff marks it `completed`. Neon PostgreSQL queues a Brevo email only after a verified payment creates a pending order, then queues updates when staff move the order to processing or ready for dispatch. The Neon scheduled function sends and retries those messages. The emails include the customer first name, order number, item variants, quantities, totals, and status-specific next steps. Made-to-order items are described as taking approximately 15 days. Paystack checkout and its verified webhook are not connected yet, so no real payment confirmation emails can be generated until that integration is completed.

Staff roles are `super_admin`, `support_staff` and `technical_officer` (shown in the admin UI as **Technical Staff**). Support Staff can manage operational work and view status reports. Super Admin and Technical Staff have full admin and finance access; Technical Staff cannot create staff accounts or grant/revoke roles. Super Admin can create Support Staff and Technical Staff accounts with an email and initial password. All admin roles can change their own password in Settings. Passwords are sent to Neon Auth and are not stored in the app database.

Bootstrap the first Super Admin by creating its email/password account in Neon Auth, then run this once in the intended Neon database with that user's Auth ID:

```sql
INSERT INTO public.user_roles (user_id, role) VALUES ('<Neon Auth user id>', 'super_admin');
```

## Environment

- `VITE_NEON_AUTH_URL`, `VITE_NEON_DATA_API_URL`: browser-safe Neon endpoints.
- `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_DATA_API_URL`: server-side Neon settings.
- `PAYSTACK_SECRET_KEY`: server-only payment provider credential, required before enabling checkout.
- `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`: server-only transactional email settings.
- `BREVO_LOGO_URL`: optional HTTPS URL for the brand image in transactional emails. The email shows the BEADWITHBLESSO wordmark when the logo is not supplied.
- `PUBLIC_SITE_URL`: canonical public origin for generated sitemap links.

## Deployment

The Vite/Nitro build targets Vercel. Configure the production provider variables in Vercel and deploy only after Neon migrations, Paystack verification/webhook, and transactional emails are configured and reviewed.

## Brand assets

Existing product and editorial imagery is kept in the public assets directory. The final brand logo can be added when supplied.

### Product photos

Product image uploads use Cloudinary signed uploads. Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and the server-only `CLOUDINARY_API_SECRET` in the deployment environment. Never add these values to the browser environment.
