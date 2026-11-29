# 🎒 Campus Lost & Found Portal

A responsive, database-driven full-stack web app where students report lost/found items, search listings, submit claims and track recovery.

**Stack:** HTML5 · CSS3 · JavaScript ES6+ modules (Fetch + async/await) · Node.js · Express 4 · MongoDB (Mongoose) · JWT auth · Postman · Git/GitHub

## Features (mapped to the brief)
| Requirement | Where |
|---|---|
| Home page, recent items, search | `public/index.html`, `js/home.js` |
| Register / login / logout / protected access | `routes/auth.js`, `middleware/auth.js`, `requireLogin()` in `js/ui.js` |
| Lost & found reports (+ optional image) | `report.html`, `routes/items.js`, `middleware/upload.js` |
| Keyword search + category / location / type filters | `GET /api/items` |
| Claim management (submit, approve, reject, withdraw) | `routes/claims.js`, `item.html` |
| User dashboard | `dashboard.html` (listings, my claims, claims received) |
| Admin dashboard + statistics | `admin.html`, `routes/admin.js` (Chart.js) |
| **Custom features** | duplicate / possible-match alerts, date sorting, campus-building filter, admin charts |
| 10+ sample records | `npm run seed` (12 items, 3 users, 2 claims) |
| Postman (8+ cases) | `postman/LostFound.postman_collection.json` (18 requests/tests) |

## Run locally
```bash
git clone <your-repo-url> && cd campus-lost-found
npm install
cp .env.example .env      # set MONGODB_URI and a long random JWT_SECRET
npm run seed              # sample data
npm run dev               # http://localhost:5000
```
Seed logins — admin: `admin@campus.test / Admin@1234` · students: `asha@campus.test` / `ravi@campus.test` with `Student@123`.

## REST API
| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/logout` | public |
| GET | `/api/auth/me` | user |
| GET | `/api/items?q=&type=&category=&building=&location=&status=&sort=&page=&limit=` | public |
| GET | `/api/items/:id` | public |
| GET | `/api/items/mine` | user |
| GET | `/api/items/duplicates?type=&category=&title=` | user |
| POST | `/api/items` (multipart or JSON) | user |
| PUT / DELETE | `/api/items/:id` | owner or admin |
| PATCH | `/api/items/:id/status` | owner (open/resolved) or admin |
| POST | `/api/claims` | user (not own item) |
| GET | `/api/claims/mine`, `/received`, `/item/:itemId` | user / owner |
| PATCH | `/api/claims/:id/status` (approved/rejected) | item owner or admin |
| DELETE | `/api/claims/:id` | claimant (pending only) |
| GET | `/api/admin/stats`, `/claims`, `/users` | admin |
| PATCH | `/api/admin/users/:id/role` | admin |

## Security measures
bcrypt (cost 12) password hashing · JWT in `httpOnly` + `SameSite=Lax` cookie (Bearer header also accepted for Postman) · role-based authorization and ownership checks · express-validator on every input · `express-mongo-sanitize` (NoSQL injection) · regex escaping for search · Helmet (CSP, headers) · rate limiting · 10 KB JSON limit · upload whitelist (type, 2 MB, random filenames) · generic login error · HTML-escaping of all rendered user data (XSS) · stack traces hidden in production · unique DB index prevents duplicate claims.

## Deploy (Render + MongoDB Atlas)
1. Atlas: create free M0 cluster → Database Access user → Network Access `0.0.0.0/0` → copy connection string.
2. Push to GitHub. Render → **New Web Service** → pick repo.
   Build: `npm install` · Start: `npm start`
3. Env vars: `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`.
4. Once live, seed once from your laptop: set `MONGODB_URI` to the Atlas string and run `npm run seed`.
5. Note: Render free disk is ephemeral, so uploaded photos vanish on redeploy. Seed data has no photos; for permanent images use Cloudinary or a Render persistent disk.

## Postman
Import the collection, run it with the Collection Runner on a freshly seeded DB. Clear localhost cookies first (requests 01–02 must be unauthenticated). Screenshot the runner results for the report.

## AI disclosure
See `docs/AI_DISCLOSURE.md`.
