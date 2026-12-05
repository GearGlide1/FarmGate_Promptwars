# FarmGate

React frontend with an Express API backed by Firebase Authentication and the default Firebase Realtime Database in `asia-southeast1`.

## Local setup

Use Node.js 24.12 or newer for the current Firebase client dependency. Run `npm install`, copy `.env.example` to `.env`, and configure Application Default Credentials for the Firebase Admin SDK. For local development, set `GOOGLE_APPLICATION_CREDENTIALS` to the absolute path of a service account JSON file outside this repository. Never commit that file. On Google Cloud Run, use its attached service account instead.

The API uses `FIREBASE_PROJECT_ID=farmgate-81a7b` and `FIREBASE_DATABASE_URL=https://farmgate-81a7b-default-rtdb.asia-southeast1.firebasedatabase.app`. The Admin SDK is initialized in `server/firebase.js`; it bypasses database rules, so protected routes verify Firebase ID tokens, roles, and record access. Client database rules in `database.rules.json` deny direct reads and writes.

Start the API with `npm run server` and the Vite frontend with `npm run dev`. The frontend currently uses its mock service adapter; it is not yet connected to Firebase Authentication or the API. Do not treat role switching in the mock UI as real authorization.

## Demo data

`npm run seed:demo` copies the synthetic fixtures from `src/services/mock/seedData.ts` to `/demo/farmgate-v1` in the configured RTDB using the signed-in Firebase CLI. It removes fixture phone numbers before upload and refuses to replace an existing demo subtree. Inspect the remote data before intentionally reseeding with `npm run seed:demo -- --force`. Demo profiles are not Firebase Authentication users and are not used as live `/users` records. Live API records use `/users` and `/market` separately.

To select or verify the project locally: `npx firebase use farmgate-81a7b` and `npx firebase database:instances:list --project farmgate-81a7b`. The database instance location is set when the instance is created; the explicit database URL selects the existing `asia-southeast1` instance. No region migration is performed by the CLI command.

## API

`GET /api/health` and `POST /api/parse-listing` are public. The parser accepts `{ "transcript": "...", "today": "YYYY-MM-DD" }` and returns an editable draft; it never publishes a listing. It currently uses conservative local extraction, not a live AI provider. Hindi voice capture, Groq transcription, rate limiting, and transcript caching remain to be implemented.

`/api/v1/*` requires a Firebase ID token in `Authorization: Bearer <token>`. `POST /api/v1/onboard` creates a farmer or buyer profile for a newly authenticated user; hub profiles require private provisioning. Existing routes cover listings, requirements, deals and offers, quotes and confirmations, orders, receiving, inspection, dispatch, delivery, and simulated settlement. The current server is an initial backend and needs integration testing against the Auth/Database emulators before deployment.

Run `npm test` and `npm run build` for the existing frontend checks. The demo walkthrough remains in the mock UI: sign in as farmer, review a listing and demand, switch to buyer for an offer, return to farmer for the counterparty confirmation, then use the hub view for inspection and dispatch. These actions currently stay in browser local storage; the seeded remote fixture is a separate server-side demonstration dataset.
