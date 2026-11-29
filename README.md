
# 🎒 Campus Lost & Found Portal

A responsive, database-driven full-stack web app where students report lost/found items, search listings, submit claims and track recovery.

**Stack:** HTML5 · CSS3 · JavaScript ES6+ modules (Fetch + async/await) · Node.js · Express 4 · MongoDB (Mongoose) · JWT auth · Postman · Git/GitHub

## Features

| Requirement | Where |
|---|---|
| Home page, recent items, search | `public/index.html`, `js/home.js` |
| Register / login / logout | `routes/auth.js`, `middleware/auth.js` |
| Lost & found reports | `report.html`, `routes/items.js` |
| Keyword search and filters | `GET /api/items` |
| Claim management | `routes/claims.js`, `item.html` |
| User dashboard | `dashboard.html` |
| Admin dashboard and statistics | `admin.html`, `routes/admin.js` |
| Custom features | Duplicate alerts, date sorting, campus-building filter |
| Sample records | `npm run seed` |
| Postman tests | `postman/LostFound.postman_collection.json` |

## Run locally

```bash
git clone <your-repo-url>
cd campus-lost-found
npm install
cp .env.example .env
npm run seed
npm run dev
```

## Security measures

- Password hashing using bcrypt
- JWT authentication
- Role-based authorization
- Input validation
- NoSQL injection protection
- Helmet security headers
- Rate limiting
- XSS protection

## Deployment

The project can be deployed using Render and MongoDB Atlas.

## Postman

Import the Postman collection from the `postman` folder and run the API tests.

## AI disclosure

See `docs/AI_DISCLOSURE.md`.
