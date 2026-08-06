# Nectar ICL (Frontend)

Nectar ICL is an internal incident operations dashboard used by the team to monitor incident health, manage response workflows, and review analytics.

Production app:

- `https://incident-op.netlify.app`

## What This Frontend Covers

- Dashboard summary for incident status and performance signals
- Separate incident and service-request lists with search, filters, pagination, and CSV export
- Incident detail view for notes, status updates, escalation actions, and authenticated activity history
- Analytics page for SLA and MTTR tracking
- In-app "How To Use" guide for onboarding and daily operations

## Tech Stack

- React 19
- TypeScript
- Vite
- Tailwind CSS
- React Router

## Local Development

1. Install dependencies:

```powershell
npm install
```

2. Create a local env file:

```env
VITE_API_BASE_URL=<your-api-base-url>
```

3. Start development server:

```powershell
npm run dev
```

4. Build for production:

```powershell
npm run build
```

5. Preview production build:

```powershell
npm run preview
```

## Environment Variables

- `VITE_API_BASE_URL`: Optional API base URL used only by the local Vite development server. Netlify production and deploy-preview builds use the same-origin `/api` proxy configured in `netlify.toml`.

## Core User Flow

1. Open Dashboard to review active risk and summary metrics.
2. Go to Incidents for operational issues or Requests for service work, then search/filter and open a record.
3. Update incident status, add notes, and escalate if required.
4. Review Analytics to validate response quality trends.

## Test Scenario (Recommended)

Use this flow to validate the UI end-to-end:

1. Create a high-severity incident from the Incidents page.
2. Open the incident details and add investigation notes.
3. Change incident status and confirm updates reflect in list/dashboard.
4. Use search and filters to find the incident quickly.
5. Check Analytics to confirm metrics refresh.

## Deploy Notes (Frontend)

- Hosted on Netlify.
- Production and deploy previews send API requests through the same-origin `/api` proxy.
- Do not configure `VITE_API_BASE_URL` in Netlify; it is only for direct API access during local development.

# Invite-only authentication

This app uses `@netlify/identity`. Identity must be tested on a Netlify deploy or deploy preview; it is not available through the project's custom local dev server.

In the frontend Netlify project:

1. Enable Identity under **Project configuration > Identity**.
2. Set registration to **Invite only** and leave email/password enabled.
3. Invite each team member from the Identity users page.
4. Invitees enter their full name while accepting the invitation. Existing users can update their name from the profile card in the menu.
5. Assign one role per user: `viewer`, `responder`, or `admin`. A user without a recognized role is safely treated as a read-only viewer.

The separate API project must have `IDENTITY_SITE_URL=https://incident-op.netlify.app` and `FRONTEND_ORIGIN=https://incident-op.netlify.app` configured for all deploy contexts.

## Activity timeline

The incident detail page shows the latest activity first, including the actor's display name and role, timestamp, action, and safe field-change summaries. Existing incidents show a historical creation entry; new changes are attributed to the signed-in Identity user.

## Incidents and requests

Operational incidents and service requests have dedicated navigation, create, list, detail, and export flows. Requests retain priority and duration tracking but are excluded from incident SLA, MTTR, severity, and compliance reporting.
