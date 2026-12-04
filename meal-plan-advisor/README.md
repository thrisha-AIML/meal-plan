# Meal Plan Substitution Advisor — No Login + MongoDB

This project opens directly into the Meal Plan Advisor. There is no registration, sign-in, JWT, or user account. The React frontend uses an Express API and MongoDB Atlas to save one shared application meal-plan state. Anyone using this same deployed app/database will see the same shared plan; do not use this setup for private per-person data.

## Requirements
- Node.js 18 or newer
- A MongoDB Atlas cluster (or another MongoDB connection URI)

## Setup
1. Extract this folder and open it in VS Code.
2. Run `npm install`.
3. Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`).
4. In `.env`, replace `MONGODB_URI` with your real MongoDB connection string. The database user needs read/write access to `meal_plan_advisor`. Do not share `.env` or commit it to GitHub.
5. In Atlas Network Access, allow the IP address of the computer running the backend.
6. Run `npm run dev:all`.
7. Open http://localhost:5173.

The backend API runs at http://localhost:4000. Check http://localhost:4000/api/health for MongoDB connection status.

## Optional ingredient seed
Run `npm run seed:ingredients` in a separate terminal after configuring `.env` to seed the sample ingredient catalog. The sample ingredient data is demonstration data and marked unverified; the current substitution engine still uses the bundled frontend catalog for calculations.

## Important
- No authentication means anyone who can reach the API can read and change the shared plan. Keep the API private or add authentication/access controls before exposing it publicly.
- Data is shared in one MongoDB record, not separated by users.
- The nutrition and allergen catalog is demonstration data. It is not validated for clinical use.
- Export backups regularly.
