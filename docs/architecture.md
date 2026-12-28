# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep React routes responsible for presentation and use a shared API client for `/api` requests. Render explicit loading, empty, accessible error, and success states for Activities, Teams, Leaderboard, and Workout suggestions. Use relative `/api` paths so Vite continues to proxy to the Express API.
- Logic tier decision: Implement Express routes and small services in `octofit-tracker/backend/src` against the API contract, returning deliberate 4xx responses for invalid IDs or missing resources rather than allowing Mongoose cast errors to become 500 responses.
- Data tier decision: Define Mongoose schemas and seed data for users, teams, activities, and the fields needed by leaderboard and workout recommendations. Mongoose document IDs remain the source of truth for relationships.
- Activity tracking approach: Implement validated activity creation and listing first. POST data will store `user`, `team`, `type`, `minutes`, computed `points`, and `occurredAt`; validate `userId` and `teamId` before creating a document.
- Team management approach: Implement team listing and creation next. Require a team name, preserve submitted `name` and `mascot`, and retain members through the team model.
- Leaderboard approach: Aggregate activity points by team, sort highest total points first, and return `teamName`, `totalPoints`, and a 1-based `rank`.
- Workout suggestions approach: Match the requested email to the seeded user, derive the first suggestion from the user's goal or recent activities, include a clear reason, and return a deliberate 4xx when the user does not exist.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Start here after implementing Mongoose models and seed data.
  - Baseline: Data contract: 4 failed, 1 passed.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Run after the data tier passes, when implementing routes and services for activities, teams, leaderboard, and workouts.
  - Baseline: API contract: 4 failed.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Run after the API contract is usable.
  - Baseline: Frontend contract: 15 failed.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Run after API and data behavior pass to check TypeScript and build integration.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Run after frontend contract tests pass to check React and Vite integration.
