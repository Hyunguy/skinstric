# Skinstric

A Next.js and TypeScript implementation of the Skinstric internship design, covering phases 1–3.

## Run

npm install
npm run dev

## Checks

npm test
npm run typecheck
npm run build

## Flow

Name and location are validated before submission to the supplied phase-one API. Gallery images are resized and encoded as Base64; the camera flow uses getUserMedia, a capture preview, and the same phase-two request. Results are sorted by confidence and can be edited, reset, and confirmed. Session storage preserves inputs and selections on refresh; photographs are held only in memory. Camera tracks stop when leaving the camera screen.

The coursework API returns randomized demographic scores. This is a UI demonstration, not a skin or identity assessment. Cosmetic concerns, skin details and weather are outside the supplied internship scope.

## API

POST https://us-central1-api-skinstric-ai.cloudfunctions.net/skinstricPhaseOne
Body: { name, location }

POST https://us-central1-api-skinstric-ai.cloudfunctions.net/skinstricPhaseTwo
Body: { image } (raw Base64)

No API keys or environment variables are needed. Deploy with Vercel's Next.js preset.
