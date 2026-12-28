# Backend architecture

```
api/*                     one small file per URL (Vercel function, also used by `npm run dev`)
  └ backend/server/*Handler.js    use cases: who may do this, and in which order
      ├ domain/                   rules only, no network: fees, deadlines, form checks, status graph
      ├ registrationRepository.js, lib/database.js     the only code that knows Supabase's API
      ├ razorpayHandler.js                             the only code that talks to Razorpay
      ├ sheetsHandler.js, google/sheetsClient.js       the only code that talks to Google
      └ lib/                      HTTP handling, timeouts and retries, text cleaning, errors
```

## Rules to keep

1. **Check everything before taking money.** The form, duplicates and the deadline are checked before a Razorpay order exists.
2. **The server decides.** Fee, owner and payment status come from Razorpay and the login, never from the browser.
3. **The database has the last word on duplicates.** Unique indexes stop simultaneous requests. A repeated payment returns the saved registration.
4. **Supabase is the record, Google Sheets is a copy.** Sheets failing never fails a registration. The backfill (`/api/*/sync-sheets`) catches up, 200 rows per run.
5. **Never repeat a write that may have worked.** `lib/httpClient.js` retries reads, and writes only on 429.
6. **Only `AppError` messages reach the browser.** Anything else is logged with a `requestId`, and the browser gets that ID.

## Adding things

- **A club:** add it to `CLUB_WORKSHEET_MAP` and to the `clubs` table.
- **A status or a status change:** edit the graph in `domain/clubStatus.js`.
- **A URL:** add a file in `api/` with `createApiHandler`, and its path to `API_ROUTES` in `vite.config.js`.
- **A table or rule in the database:** add a new migration. Never edit one that has been run.

## Before release

1. Work on a branch and open a pull request. CI runs lint, tests, build, audit and the database tests.
2. Run new migrations in Supabase, in order, **before** deploying.
3. In Vercel, check `SUPABASE_SECRET_KEY`, the three `RAZORPAY_*` values and `HACKATHON_REGISTRATION_CLOSES_AT`.
4. In Razorpay, the webhook must send `payment.captured`, `payment.failed` and `order.paid` to `/api/razorpay-webhook`.
5. To find people who paid but have no registration: `select * from audit_hackathon_payments();`
