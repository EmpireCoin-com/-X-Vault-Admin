# X-Vault Admin

Mobile-first administrator dashboard for the existing X-Vault Telegram bot database.

## Stack
- Next.js App Router + TypeScript
- Supabase Auth for administrator sign-in
- Server-only Supabase privileged client for database operations
- Existing X-Vault tables only; no database migrations are included

## Environment variables
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY (or publishable key)
- XVAULT_SUPABASE_URL
- XVAULT_SUPABASE_SERVICE_ROLE_KEY (or server-side secret key)
- XVAULT_ADMIN_EMAILS (comma-separated administrator emails)

Never expose the service-role/secret key with a NEXT_PUBLIC_ variable or commit it to this public repository.

## Local development
Copy .env.example to .env.local, fill the keys, then run:

    npm install
    npm run dev

## Deployment
Deploy as a Node.js Next.js application, such as on Vercel. Add all environment variables in the hosting dashboard, then deploy the main branch.

## Features
- Supabase Auth login with server-side email allowlist enforcement
- Overview counts
- Video list, create, activate/deactivate
- Required channel list, create, activate/deactivate
- Per-video channel assignments using xvault_video_task_channels
- User list and database block-flag control
- Delivery history
- Settings read/write using the actual schema: id=true, video_expiry_seconds, allow_repeat_delivery

## Operational notes
- User blocking updates xvault_users.is_blocked; enforcement by the Telegram bot must be verified separately.
- Settings are saved to xvault_settings; runtime effect depends on the deployed webhook reading those values.
- The dashboard does not alter the Telegram bot, Edge Function, or database schema.
