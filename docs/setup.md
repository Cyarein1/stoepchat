# Set-up

How to run StoepChat on your own computer, and how to put it online.

## Run it locally

You need Node.js 22 or newer and Docker Desktop (running).

1. Install packages: `npm install`
2. Start a local Supabase: `npm run db:start`. The first run downloads several
   images and applies the migrations.
3. Copy `.env.example` to `.env.local`. `npm run db:status` prints the local
   Supabase URL and keys. Add an OpenAI key (the account needs API credit) and a chat
   model that supports structured outputs, such as `gpt-6.1-terra` with
   `OPENAI_CHAT_EFFORT=low`. Fill in
   `CRON_SECRET` as described there. Set `OPERATOR_EMAIL` to the address you will sign in with, such as
   `me@example.test`. Leave the Resend values empty.
4. Start the app: `npm run dev`, then open http://localhost:3000
5. Sign in with that address. New owners need an invitation, which you give them under
   Settings > Manage invitations. Locally, emails are not really sent. Every email the
   app sends, to owners and customers, is at http://127.0.0.1:54324
6. Give your business a name, then add a website, photos, files or text. On your own
   computer a test website at `http://localhost:<port>` works too. Follow the checklist on the
   home page until your bot is live.
7. Try a handover: open your chat from the Share page and ask for a refund.
8. Load the demo business with `npm run demo`, then open
   http://localhost:3000/chat/blue-crane-auto-care
9. Try the website button: paste the code from the Share page into any HTML file and open
   it through a local web server.

10. Try WhatsApp without a Meta account. In `.env.local`, make up the three `WHATSAPP_` keys (16
    characters or more) and set `WHATSAPP_API_URL=http://127.0.0.1:4010`. Connect the demo with
    `npm run whatsapp:connect -- blue-crane-auto-care 100000000000001 "+27 11 555 0100"`, then
    run `npm run whatsapp:pretend` and type as the customer.

After pulling new migrations, run `npx supabase migration up`.

## Commands

| Command             | What it does                                                 |
| ------------------- | ------------------------------------------------------------ |
| `npm test`          | Unit tests (Vitest)                                          |
| `npm run test:db`   | Access control and search tests, run inside Postgres (pgTAP) |
| `npm run demo`      | Create the demo business, or reset its information           |
| `npm run eval`      | Ask the demo bot 287 questions and mark the replies. Uses OpenAI credit. `npm run eval -- 3` asks each one 3 times, `npm run eval -- 1 zu-` only the isiZulu ones |
| `npm run whatsapp:connect` | Give a business its WhatsApp number                   |
| `npm run whatsapp:subscribe` | Ask Meta to pass on an account's messages            |
| `npm run whatsapp:pretend` | Practise WhatsApp on this computer, without Meta      |
| `npm run lint`      | Lint                                                         |
| `npm run typecheck` | Type check                                                   |
| `npm run db:reset`  | Rebuild the local database. **Deletes local data**           |
| `npm run db:types`  | Regenerate TypeScript types after changing the schema        |

## Put it online

The demo runs on Vercel and a hosted Supabase project, both in Ireland (`dub1` in
[vercel.json](../vercel.json), `eu-west-1`), so the app and its database are close together.

1. Put the online settings in `.env.online`, with the same names as `.env.example`. Git and
   Vercel uploads both ignore it. Use a different `CRON_SECRET` from the local one.
2. Create the tables: `npx supabase login`, `npx supabase link`, then
   `npx supabase db push --remote --dry-run` to see what would change, and again without
   `--dry-run`.
3. Add the settings to the Vercel project, then publish with `npx vercel deploy --prod`.
   `npx vercel deploy --dry` lists the files first. `vercel link` adds a token to
   `.env.local` and lines to `.gitignore` that also hide `.env.example`; undo both.

**On a hosted Supabase project** these are set in its dashboard, not in code:

- Set the site URL to the app's address. Sign-in links start with it.
- Connect an email service under custom SMTP. For Resend: host `smtp.resend.com`, port 465,
  user `resend`, and a Resend API key as the password. Supabase's own test email only reaches the
  project's team, and new free projects cannot change the email text without this.
- Use [supabase/templates/sign-in.html](../supabase/templates/sign-in.html) for both the
  "Confirm signup" and "Magic link" emails.
- For Google sign-in, enable the Google provider, add `<APP_URL>/auth/callback` to the
  redirect URLs, then set `NEXT_PUBLIC_GOOGLE_SIGN_IN=true`.

**The 24-hour expiry and review reminders** are started by a schedule inside the database,
which needs to know where the app is. Run this once in the SQL editor (locally: Supabase Studio at
http://127.0.0.1:54323), with the same secret as `CRON_SECRET`:

```sql
select vault.create_secret('https://your-app.example', 'app_url');
select vault.create_secret('<CRON_SECRET>', 'cron_secret');
```

For a local app, use `http://host.docker.internal:3000`. `npm run db:reset` clears both.

**`OPERATOR_EMAIL`** is the address of the person who runs the app. Set it in Vercel too. Whoever signs in with
it can invite owners, and it gets an email when something breaks. It is also the address people can contact, so
everyone can see it on the privacy page. Without it, `npm run build` stops with a message.

**Real emails** need `RESEND_API_KEY` and `EMAIL_FROM`, on a domain verified with Resend.
The online demo has no domain yet. It uses Resend's test sender, which only delivers to the
Resend account's own address, so other people cannot sign up or receive replies there.
Signing in, a handover, and the owner's reply by email were tested online with that address.

**WhatsApp** needs a Meta developer account and an app with the WhatsApp product. In Meta's settings:

1. Under API Setup, take the test number and its "phone number ID", and add your own phone as a
   recipient. A test number only writes to phones on that list.
2. Put `WHATSAPP_ACCESS_TOKEN` (the one on that page expires quickly; a system user token lasts
   longer), `WHATSAPP_APP_SECRET` (App settings > Basic) and a made-up `WHATSAPP_VERIFY_TOKEN` in
   Vercel. Leave `WHATSAPP_API_URL` out. Publish again.
3. Under Configuration, set the callback URL to `<APP_URL>/api/whatsapp` with the same verify token,
   and subscribe to `messages`.
4. Connect the number to a business with `npm run whatsapp:connect`, using the online settings.
5. Under App settings > Basic, set the privacy policy URL to `<APP_URL>/privacy`, then publish the app
   with Meta. Until then Meta delivers no real messages, not even from the owner's own phone. The name
   on that page comes from `src/lib/operator.ts`, and the email address from `OPERATOR_EMAIL`.
6. Run `npm run whatsapp:subscribe -- <messaging account id>` and paste the access token when asked. It
   tells Meta to pass on that account's messages. Meta's website has no button for this, and without it
   the webhook's own test works while real messages never arrive.
7. Replace the quick-expiring token with a system user token. In Meta Business settings > System users, add an
   Employee and assign three things with **full access**: the app, the WhatsApp account and its linked
   Messaging account. Generate the token with only `whatsapp_business_messaging` and
   `whatsapp_business_management`. With "view only" on the Messaging account, Meta refuses every reply (error
   10), even though messages still come in. A change of access works at once, without a new token.
   A token without an end date stops only when someone revokes it or takes away its access, so treat it like
   a password.

If customers write but get nothing, look for `whatsapp_refused` in the live log. The owner gets an
email, and sees "WhatsApp couldn't deliver this" in the chat. To try that here, type `/refuse 10` or
`/fail 131026` in `npm run whatsapp:pretend`. Codes 10 and 131005 mean the token may not send, 190 that it has expired.
