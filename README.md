# Expense Tracker (MERN)

[![API tests](https://github.com/danish-faisal/ExpenseTracker_MERN/actions/workflows/test.yml/badge.svg)](https://github.com/danish-faisal/ExpenseTracker_MERN/actions/workflows/test.yml)

A full-stack expense tracker: a React front end and an Express REST API that stores income and expense entries in MongoDB. The single deployed service serves both the API and the built React app.

**Live demo:** https://expense-tracker-mern-fullstack.onrender.com/

> The demo runs on Render's free tier. If no one has used it recently, the first request can take up to a minute while the service wakes up.
> The demo is one shared, public ledger with no sign-in. Anyone can add or delete entries, so please don't enter real data.

<img src="docs/screenshot.png" alt="Expense Tracker screenshot: balance, income and expense totals, transaction history and the add-transaction form" width="360">

## Contents
- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Data model](#data-model)
- [REST API](#rest-api)
- [Running it locally](#running-it-locally)
- [Configuration](#configuration)
- [Tests](#tests)
- [Deployment](#deployment)
- [Security notes](#security-notes)
- [Limitations and possible next steps](#limitations-and-possible-next-steps)
- [Project history](#project-history)

## What it does
- Shows the current balance, plus total income and total expenses.
- Lists every transaction, coloured green for income and red for expenses.
- Adds a transaction: a short description and an amount (positive for income, negative for an expense).
- Deletes a transaction (hover over it and click **x**).
- Shows the API's validation messages in the form (for example, empty text or a missing amount).

## Tech stack
| Layer | Technology |
|---|---|
| Front end | React 17 (Create React App), Context API + `useReducer` for state, axios |
| API | Node.js 22, Express 4 |
| Database | MongoDB (MongoDB Atlas in production) via Mongoose 9 |
| Security middleware | helmet (security headers and content security policy), express-rate-limit |
| Tests | Node's built-in test runner, supertest, mongodb-memory-server |
| Hosting | Render web service (free tier) |

## Architecture
In production one Express process does two jobs: it serves the compiled React app as static files, and it handles the JSON API under `/api/v1/transactions`. In development the React dev server runs separately and proxies API calls to Express.

```mermaid
flowchart LR
    U[Browser] -->|"GET /"| S
    U -->|"JSON over HTTPS<br/>/api/v1/transactions"| S
    subgraph S[Express server on Render]
        direction TB
        M[helmet, JSON body limit,<br/>rate limits] --> R[transactions router]
        R --> C[controller:<br/>validation and responses]
        ST[static React build<br/>client/build]
    end
    C -->|Mongoose| DB[(MongoDB Atlas<br/>ExpenseTracker database)]
```

How adding a transaction flows through the app:

```mermaid
sequenceDiagram
    participant UI as React form (AddTransaction)
    participant Ctx as GlobalState context
    participant API as Express API
    participant DB as MongoDB
    UI->>Ctx: addTransaction({ text, amount })
    Ctx->>API: POST /api/v1/transactions
    API->>API: check body, then Mongoose schema validation
    alt valid
        API->>DB: insert document
        DB-->>API: saved document with _id and createdAt
        API-->>Ctx: 201 { success: true, data }
        Ctx->>Ctx: reducer ADD_TRANSACTION (balance and totals re-render)
    else invalid
        API-->>Ctx: 400 { success: false, error: [messages] }
        Ctx->>UI: reducer TRANSACTION_ERROR (message shown under the form)
    end
```

### Project structure
```
server.js                  loads configuration, connects to MongoDB, starts the server
app.js                     builds the Express app (middleware, routes, error handling)
config/db.js               MongoDB connection
config/config.env.example  template for local settings
models/Transaction.js      Mongoose schema and validation rules
controllers/transactions.js request handling for the three endpoints
routes/transactions.js     route definitions
tests/                     API tests
client/                    React app (components, context/GlobalState.js, context/AppReducer.js)
```

## Data model
One collection, `transactions`:

| Field | Type | Rules |
|---|---|---|
| `_id` | ObjectId | set by MongoDB |
| `text` | String | required, trimmed, at most 100 characters |
| `amount` | Number | required; positive for income, negative for an expense; between -1,000,000,000 and 1,000,000,000 |
| `createdAt` | Date | set by the server when the entry is created |

The balance, income and expense totals are not stored. The front end calculates them from the list of transactions.

## REST API
Base path: `/api/v1/transactions`. Every response is JSON with a `success` flag.

| Method | Path | Request body | Success | Errors |
|---|---|---|---|---|
| GET | `/api/v1/transactions` | none | `200` `{ success, count, data: [transactions] }`, oldest first | `500` |
| POST | `/api/v1/transactions` | `{ "text": "Camera", "amount": -100 }` | `201` `{ success, data: transaction }` | `400` validation messages, `413` body over 10 kB, `429` rate limit |
| DELETE | `/api/v1/transactions/:id` | none | `200` `{ success, data: {} }` | `400` malformed id, `404` not found, `429` rate limit |

Only `text` and `amount` are read from a POST body; `_id` and `createdAt` are always set by the server.

Example:
```bash
curl -X POST http://localhost:5000/api/v1/transactions \
  -H "Content-Type: application/json" \
  -d '{"text": "Freelance work", "amount": 500}'
```
```json
{
  "success": true,
  "data": { "_id": "…", "text": "Freelance work", "amount": 500, "createdAt": "…", "__v": 0 }
}
```
A validation failure looks like `{ "success": false, "error": ["Please add some text"] }`.

## Running it locally
Prerequisites: Node.js 22 and a MongoDB database (a free MongoDB Atlas cluster or a local `mongod`).

```bash
git clone https://github.com/danish-faisal/ExpenseTracker_MERN.git
cd ExpenseTracker_MERN
npm install
npm install --prefix client
cp config/config.env.example config/config.env   # then set MONGO_URI
npm run dev
```
`npm run dev` starts the API on http://localhost:5000 (with nodemon) and the React dev server on http://localhost:3000, which proxies `/api` calls to the API.

To run the production build locally instead:
```bash
npm run build --prefix client
NODE_ENV=production npm start      # serves the app and the API on http://localhost:5000
```

## Configuration
| Variable | Required | Purpose |
|---|---|---|
| `MONGO_URI` | yes | MongoDB connection string. Use a database user that can only read and write the `ExpenseTracker` database. |
| `NODE_ENV` | no | `development` enables request logging; `production` serves the React build and trusts the host's proxy for client IP addresses. |
| `PORT` | no | Port to listen on (default 5000; Render sets it automatically). |
| `TRUST_PROXY_HOPS` | no | In production, how many proxies in front of the app to trust when reading the visitor's address from `X-Forwarded-For` (default 1). Set it only when the host's proxy chain is known; a value that is too high lets clients fake their address. |

Locally, these go in `config/config.env`, which is git-ignored; start from `config/config.env.example`. On Render they are set in the service's **Environment** settings. Variables that are already set in the environment take priority over the file. Never commit a real connection string.

## Tests
```bash
npm test
```
The 24 API tests start a temporary in-memory MongoDB (downloaded automatically by mongodb-memory-server on first run), so they need no database or credentials. They cover listing, creating and deleting transactions, validation and malformed input, ignoring client-supplied ids and dates, JSON error responses, security headers, the write rate limit, and how the limiter identifies clients behind proxies. GitHub Actions runs them on every push and pull request.

There are no automated tests for the React front end yet.

## Deployment
The app runs as a single Render web service (free tier):

| Setting | Value |
|---|---|
| Branch | `main` (auto-deploys on each commit; a commit message containing `[skip render]` skips the deploy) |
| Build command | `npm run build` (installs the server and client packages, then builds the React app) |
| Start command | `npm start` |
| Node version | 22, from `engines` in `package.json` |
| Environment | `MONGO_URI`, `NODE_ENV=production` |

The database is a MongoDB Atlas free-tier cluster. The app connects as a database user limited to the `ExpenseTracker` database.

## Security notes
- **No authentication.** This is deliberate for a demo: all visitors share one ledger. The API is not suitable for real financial data without adding user accounts and per-user data.
- **Abuse limits:** 300 API requests and 60 writes (adds and deletes) per 15 minutes per client address, with request bodies limited to 10 kB. Adding a fake `X-Forwarded-For` address does not get around them. On Render, the app cannot reliably tell visitors apart (the host's proxy chain is not documented), so in practice the limits act as one shared cap for all visitors, which is acceptable for a demo.
- **Input handling:** the server accepts only `text` (string, at most 100 characters) and `amount` (finite number within ±1,000,000,000). Objects such as `{"$gt": ""}` are rejected, and malformed ids return `400` instead of a server error.
- **Headers:** helmet sets a content security policy (scripts from the same origin only; Google Fonts allowed for the Lato font), HSTS, `X-Content-Type-Options` and related headers, and removes `X-Powered-By`.
- **Secrets:** configuration comes from environment variables. An early version of this repository committed a database connection string; that database user was deleted in December 2026 and replaced with a least-privilege user whose password has never been in the repository.
- **Dependencies:** `npm audit` reports no known vulnerabilities in the server's production dependencies (December 2026). Create React App (`react-scripts` 5) is no longer maintained, and its build tooling carries known advisories. These affect the build machine, not the compiled app served to users.

## Limitations and possible next steps
- No user accounts: add sign-up and sign-in with per-user ledgers before storing anything real.
- No editing of existing entries, no categories or dates chosen by the user, and no pagination.
- The currency symbol is fixed to `$`.
- Rate limits are counted in memory, so they reset when the service restarts and would not be shared across several instances.
- Front-end tests are missing, and the front end still uses Create React App and React 17. Moving to Vite and a current React version would be the next maintenance step.

## Project history
- **February 2022:** written by hand as a learning project while I was teaching myself the MERN stack, following a common MERN expense-tracker design (React Context with a reducer, a `/api/v1/transactions` REST API). The React front end came first (in the separate [ExpenseTracker](https://github.com/danish-faisal/ExpenseTracker) repository), then the Express and MongoDB API and the full-stack app in this repository.
- **April 2022:** deployed on Heroku.
- **September 2022:** moved the deployment to Render and fixed the build and start scripts for the new host.
- **December 2026:** maintenance pass. I replaced the database credential that an early commit had exposed with a new least-privilege database user and moved all configuration to environment variables. An AI coding agent (Claude Code), working under my direction, then made the code and documentation changes:
  - input validation, security headers, rate limits and JSON error handling
  - upgraded server dependencies (Mongoose 6 → 9, Express 4.17 → 4.22, axios 0.25 → 1.x) and Node 22 pinned
  - the API test suite and the CI workflow
  - clearer error messages in the UI
  - this README
