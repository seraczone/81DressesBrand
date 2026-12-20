# Supabase setup

1. Create a Supabase project and run `supabase/migrations/202612180001_initial_store.sql` in the SQL Editor (or with the Supabase CLI).
2. Add the project URL and publishable key to `.env.local` using the names in `.env.example`. The publishable key (older projects call this the anon key) is intended for browser use; never put a secret or service-role key in this app.
3. In Authentication settings, enable email sign-in and set the site's URL and redirect URLs to the deployed storefront URL (and local development URL).
4. Create the first admin account by signing in through `/#admin`. Then run `insert into public.profiles (id, is_admin) select id, true from auth.users where email = 'YOUR_ADMIN_EMAIL' on conflict (id) do update set is_admin = true;` in the SQL Editor.

Public catalogue reads, enquiries, appointment requests, order requests and catalogue image reads are enabled by the migration. Admin access is controlled by `profiles.is_admin` and row-level security. Payment processing and owner email notifications are not configured yet; order requests are stored with payment marked `not_enabled`.

## Deploy to Vercel

1. Push the project to a Git provider and import the repository in Vercel. The included `vercel.json` configures Vite to build with `npm run build`, publish `dist`, and serve the SPA entry point for direct URL requests.
2. In Vercel Project Settings → Environment Variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the values from your local `.env`. Add them to the Production, Preview, and Development environments as needed. Never add a Supabase secret or service-role key.
3. Deploy the project, then add the production domain to Supabase Authentication → URL Configuration as the Site URL and an allowed redirect URL. Keep the local URL there for development.
4. Admin sign-in is available at `https://YOUR_DOMAIN/#admin`. After the first admin user signs in, grant access using the SQL statement above.
