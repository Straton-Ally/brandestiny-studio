# Welcome to your Lovable project

TODO: Document your project here

## Flow integration

Every client brief is saved to SQLite first. The briefs API (`server/`) then sends it to the Flow app (the company's internal app) over a signed webhook. Flow creates a requirements doc and a task and returns links to them, which appear on the brief's page in `/admin`.

The visitor never waits for Flow. If Flow is down, the brief stays **Sending to Flow…** and is retried after 1 min, 5 min, 15 min, 1 h, 3 h, then every 6 h. After 12 tries it is marked **Not delivered**. Code: `server/flowAppSync.mjs`.

### Setup

Set these on the server at runtime. Never use `VITE_` names or Docker build args for them, because the secret must not reach the browser.

| Variable | Example | Purpose |
|---|---|---|
| `FLOW_INTAKE_URL` | `https://flow.stratonally.com/api/integrations/brandestiny/brief` | Full Flow intake endpoint |
| `FLOW_INTAKE_SECRET` | output of `openssl rand -hex 32` | Shared HMAC secret. Use the same value as `BRANDESTINY_INTAKE_SECRET` in the Flow app |
| `PUBLIC_SITE_URL` | `https://www.brandestiny.co.uk` | Used to send Flow a link back to the brief in `/admin` |

Sending is off until both `FLOW_INTAKE_URL` and `FLOW_INTAKE_SECRET` are set. Briefs received while it is off show **Not sent**.

### Resending

On a brief's page in `/admin`, the **Flow** card shows the delivery state:

- **Not delivered** (Flow rejected it, for example with `Invalid signature`): fix the cause, then click **Resend to Flow**.
- **Not sent** (an older brief, or one received while sending was off): click **Send to Flow**.

The dashboard shows a warning while any brief is **Not delivered**. Flow treats a repeat delivery of the same brief as a duplicate, so resending is safe.

### Testing locally

1. Run the Flow app locally (it listens on port 3000).
2. Add the following to `.env.local`, which `npm run dev:api` reads:

   ```
   FLOW_INTAKE_URL=http://localhost:3000/api/integrations/brandestiny/brief
   FLOW_INTAKE_SECRET=<the same value as BRANDESTINY_INTAKE_SECRET in the Flow app>
   PUBLIC_SITE_URL=http://localhost:8080
   ```

3. Run `npm run dev:api` and `npm run dev`, then submit a brief.
4. With Flow stopped, the brief shows **Sending to Flow…** and retries. Start Flow, and the next try succeeds.

Server tests: `npm run test:server`. They run a local stub of Flow and never touch real data.
