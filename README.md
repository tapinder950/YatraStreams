<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run Yatra Streams locally

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/1e216706-36fb-4085-bd59-0100bff94e9d

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Create `.env.local` from `.env.example`
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
4. Apply the SQL in [supabase/schema.sql](supabase/schema.sql) to your Supabase project
5. In Supabase Auth, enable Google and add your local/prod callback URLs
6. If you use the server-side video helpers, set `GEMINI_API_KEY` in `.env.local`
7. Run the app:
   `npm run dev`

## Supabase notes

- The app expects three public tables: `streamers`, `events`, and `user_profiles`.
- Realtime should be enabled for those tables if you want live UI updates without refreshing.
- Admin access is granted to `tapinder950@gmail.com` by default, and the SQL policy file reflects that.
