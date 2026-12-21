# Budget & Expense Tracker

A MERN-stack personal finance application for managing user authentication (with email OTP verification), monthly budgets, daily expenses, and monthly budget-vs-expense comparisons, complete with interactive Swagger (OpenAPI 3.0) documentation.

---

## Project Structure

```text
project3/
├── backend/
│   ├── config/
│   │   ├── mail.js               # Nodemailer transporter
│   │   ├── otp-generator.js      # 6-digit OTP generator
│   │   └── swagger.js            # OpenAPI 3.0 spec & component schemas
│   ├── controller/
│   │   ├── authController.js     # Register, verify OTP, resend OTP, login
│   │   ├── budgetController.js   # Budget CRUD & monthly lookup
│   │   └── expenseController.js  # Expense CRUD, timestamp filter & budget comparison
│   ├── middleware/
│   │   ├── authMiddleware.js     # JWT Bearer verification (populates req.user)
│   │   └── rateLimitMiddleware.js # IP-based rate limiters for /api/auth/*
│   ├── models/
│   │   ├── budget.js             # BudgetModel schema
│   │   ├── expense.js            # Expense schema (with timestamps)
│   │   ├── otp.js                # OTP schema
│   │   └── user.js               # User schema
│   ├── routes/
│   │   ├── authRoutes.js         # /api/auth/*
│   │   ├── budgetRouter.js       # /api/budget/*
│   │   └── expenseRouter.js      # /api/expense/*
│   ├── tests/
│   │   └── api.test.js           # Node test suite for APIs, middleware & Swagger
│   └── index.js                  # Express app, Swagger UI, DB connection
└── frontend/
    ├── src/
    │   ├── api/client.js         # Fetch client for Auth, Budget, and Expense APIs
    │   ├── pages/
    │   │   ├── user.jsx          # Sign In, Create Account, Verify/Resend OTP
    │   │   ├── budget.jsx        # Set, list, edit, and delete budgets
    │   │   └── expense.jsx       # Monthly summary/comparison, add & edit expenses
    │   └── App.jsx               # Session state, navigation, month/year selector
    └── vite.config.js            # Proxies /api to backend PORT from backend/.env
```

---

## Setup & Running Locally

### 1. Environment Variables (`backend/.env`)

Configure these keys in `backend/.env`:

- `PORT` (e.g. `5000`; defaults to `8081` if unset)
- `MONGODB_URI`
- `BASE_URL` (e.g. `http://localhost:5000`)
- `FRONTEND_URL` (e.g. `http://localhost:5173`)
- `EMAIL_PROVIDER`, `EMAIL_USER`, `EMAIL_PASSWORD`
- `JWT_SECRET`, `JWT_EXPIRES_IN`

### 2. Install & Run

```bash
# Backend
npm --prefix backend install
npm --prefix backend run dev      # starts Express + nodemon
npm --prefix backend test         # runs node --test tests/*.test.js

# Frontend
npm --prefix frontend install
npm --prefix frontend run dev     # starts Vite dev server (proxies /api -> backend PORT)
npm --prefix frontend run lint
npm --prefix frontend run build
```

### 3. Swagger API Docs

When the backend is running (for example on `PORT=5000`):

- **Interactive UI**: `http://localhost:5000/api-docs`
- **Raw OpenAPI JSON**: `http://localhost:5000/api-docs.json`

Protected endpoints use `BearerAuth` (`Authorization: Bearer <JWT>`).

---

## Authentication & Middleware Flow

1. **Auth endpoints (`/api/auth`)** (rate-limited via `backend/middleware/rateLimitMiddleware.js`, returning `429` with `RateLimit` / `Retry-After` headers when exceeded):
   - `POST /api/auth/create-account` — Registers a user, hashes a 5-minute OTP, and emails it (`10` requests / 15 min per IP).
   - `POST /api/auth/verify-otp` — Verifies the latest unexpired OTP and marks the user `isVerified: true` (`5` requests / 15 min per IP).
   - `POST /api/auth/resend-otp` — Clears old OTPs and emails a new OTP (`5` requests / 15 min per IP).
   - `POST /api/auth/login` — Authenticates verified users and returns a signed JWT (`{ userId, email }`) (`10` failed attempts / 15 min per IP; `skipSuccessfulRequests: true`).
2. **Auth middleware (`backend/middleware/authMiddleware.js`)**:
   - Reads the `Authorization` header and requires a `Bearer <token>` prefix (`401` if missing/malformed).
   - Verifies the JWT with `process.env.JWT_SECRET` (`401` if invalid or expired).
   - Attaches the decoded payload to `req.user`.
   - Both `/api/budget` and `/api/expense` are mounted behind `authMiddleware`, and controllers resolve the owner ID via `req.user?.userId || req.user?._id`.

---

## Detailed Working of the Budget API (`/api/budget`)

### Data Model (`BudgetModel` in `backend/models/budget.js`)

| Field | Type | Description |
| :--- | :--- | :--- |
| `budget` | `Number` | Spending limit amount (must be `> 0` in controller validation) |
| `user` | `ObjectId` (`User`) | Owner of the budget (`required: true`) |
| `month` | `Number` | Calendar month (`1–12`, `required: true`) |
| `year` | `Number` | Calendar year (`>= 1`, `required: true`) |
| `createdAt` / `updatedAt` | `Date` | Managed automatically via `{ timestamps: true }` |

### Endpoints

#### 1. Create a Budget — `POST /api/budget/budget`
- **Controller**: `setBudget` in `backend/controller/budgetController.js`
- **Request Body**: `{ "budget": 25000, "month": 12, "year": 2026 }`
- **How it works**:
  1. Verifies an authenticated `userId` exists (`401` otherwise).
  2. Ensures `budget`, `month`, and `year` are provided (`400` if missing), `Number(budget) > 0`, `month` is an integer `1–12`, and `year` is an integer `>= 1`.
  3. Persists a new `BudgetModel` document scoped to `user: userId`.
- **Responses**: `201` `{ message, budget }`, `400`, `401`, `500`.

#### 2. Get Monthly Budgets — `GET /api/budget/budget/month?month=12&year=2026`
- **Controller**: `ThisMonthBudget` in `backend/controller/budgetController.js`
- **Query Parameters**:
  - `month`: integer `1–12` (required)
  - `year`: integer `>= 1` (required)
- **How it works**:
  1. Validates `month` and `year` as integers (`400` on invalid input).
  2. Queries `BudgetModel.find({ user: userId, month, year })`.
- **Responses**: `200` `{ count, budgets }`, `400`, `401`, `500`.

#### 3. Update a Budget — `PUT /api/budget/:id`
- **Controller**: `EditBudget` in `backend/controller/budgetController.js`
- **Request Body**: Any combination of `budget`, `month`, `year` (at least one required).
- **How it works**:
  1. Validates `:id` with `mongoose.Types.ObjectId.isValid(id)` (`400` if invalid).
  2. Validates `budget > 0`, `month` (`1–12`), and `year` (`>= 1`) when provided, and ensures at least one updatable field is present (`400`).
  3. Runs `BudgetModel.findOneAndUpdate({ _id: id, user: userId }, { $set: updates }, { new: true, runValidators: true })`, ensuring users can only edit their own budgets.
- **Responses**: `200` `{ message, budget }`, `400`, `401`, `404`, `500`.

#### 4. Delete a Budget — `DELETE /api/budget/:id`
- **Controller**: `DeleteBudget` in `backend/controller/budgetController.js`
- **How it works**:
  1. Validates `:id` ObjectId (`400` if invalid).
  2. Calls `BudgetModel.findOneAndDelete({ _id: id, user: userId })` so a user can only delete their own budget.
- **Responses**: `200` `{ message: "Budget Deleted Successfully" }`, `400`, `401`, `404`, `500`.

---

## Detailed Working of the Expense API (`/api/expense`)

### Data Model (`Expense` in `backend/models/expense.js`)

| Field | Type | Description |
| :--- | :--- | :--- |
| `price` | `Number` | Expense amount (`required: true`) |
| `title` | `String` | Expense category/label (`required: true`, default `"unclassified"`) |
| `note` | `String` | Optional note |
| `user` | `ObjectId` (`User`) | Owner of the expense |
| `createdAt` / `updatedAt` | `Date` | Managed automatically via `{ timestamps: true }` |

### Shared UTC Month Resolution (`resolveMonthRange`)

Both monthly expense endpoints (`GET /api/expense/month` and `GET /api/expense/month/compare`) share the `resolveMonthRange` helper in `backend/controller/expenseController.js`:
- **Option A (`?timestamp=...`)**: Accepts an ISO-8601 date string (e.g. `2026-12-10T00:00:00.000Z`) or a Unix millisecond timestamp (e.g. `1796860800000`) and extracts `getUTCFullYear()` and `getUTCMonth() + 1`.
- **Option B (`?month=12&year=2026`)**: Validates `month` (`1–12`) and `year` (`>= 1`) as integers.
- **Output**:
  - `startOfMonth = new Date(Date.UTC(year, month - 1, 1))`
  - `startOfNextMonth = new Date(Date.UTC(year, month, 1))`

### Endpoints

#### 1. Create an Expense — `POST /api/expense`
- **Controller**: `createExpense` in `backend/controller/expenseController.js`
- **Request Body**: `{ "title": "Groceries", "price": 450, "note": "Weekly run" }`
- **How it works**:
  1. Verifies authenticated `userId` (`401` if missing).
  2. Requires non-empty `title` and `price > 0` (`400` otherwise).
  3. Inserts the `Expense` document linked to `user: userId`; Mongoose sets `createdAt` and `updatedAt` automatically.
- **Responses**: `201` `{ message, expense }`, `400`, `401`, `500`.

#### 2. Update an Expense — `PUT /api/expense/:id`
- **Controller**: `EditExpense` in `backend/controller/expenseController.js`
- **Request Body**: Partial or full update with `title`, `price`, and/or `note`.
- **How it works**:
  1. Validates `:id` with `mongoose.Types.ObjectId.isValid(id)` (`400` if invalid).
  2. Validates `price > 0` (when provided) and non-empty trimmed `title` (when provided), requiring at least one field (`400` if empty).
  3. Runs `Expense.findOneAndUpdate({ _id: id, user: userId }, { $set: updates }, { new: true, runValidators: true })` so users can only modify their own expenses.
- **Responses**: `200` `{ message, expense }`, `400`, `401`, `404`, `500`.

#### 3. Get Monthly Expenses by Timestamp — `GET /api/expense/month`
- **Controller**: `getMonthlyExpenses` in `backend/controller/expenseController.js`
- **Query Parameters**: Either `month` + `year` OR `timestamp`.
- **How it works**:
  1. Resolves `[startOfMonth, startOfNextMonth)` via `resolveMonthRange`.
  2. Queries `Expense.find({ user: userId, createdAt: { $gte: startOfMonth, $lt: startOfNextMonth } }).sort({ createdAt: -1 })`.
  3. Sums all matched `price` values into `totalAmount`.
- **Responses**: `200` `{ month, year, count, totalAmount, expenses }`, `400`, `401`, `500`.

#### 4. Compare Monthly Expenses with Monthly Budget — `GET /api/expense/month/compare`
- **Controller**: `compareMonthlyExpensesWithBudget` in `backend/controller/expenseController.js`
- **Query Parameters**: Either `month` + `year` OR `timestamp`.
- **How it works**:
  1. Resolves `[startOfMonth, startOfNextMonth)` via `resolveMonthRange`.
  2. Executes two queries in parallel with `Promise.all`:
     - All user expenses whose `createdAt` falls in `[startOfMonth, startOfNextMonth)`.
     - All user budgets matching that month and year (`{ user: userId, month, year }`).
  3. Aggregates and compares totals:
     - `totalExpenses`: sum of `price` across the month's expenses
     - `totalBudget`: sum of `budget` across the month's overlapping budgets
     - `remainingBudget`: `totalBudget - totalExpenses` (negative when overspent)
     - `overspentAmount`: `totalExpenses > totalBudget ? totalExpenses - totalBudget : 0`
     - `percentageUsed`: `Number(((totalExpenses / totalBudget) * 100).toFixed(2))` when `totalBudget > 0`, otherwise `null`
     - `status`:
       - `"no_budget"` — no budgets found for the month
       - `"over_budget"` — `totalExpenses > totalBudget`
       - `"on_limit"` — `totalExpenses === totalBudget`
       - `"within_budget"` — `totalExpenses < totalBudget`
- **Responses**: `200` `{ month, year, expenseCount, totalExpenses, budgetCount, totalBudget, remainingBudget, overspentAmount, percentageUsed, status }`, `400`, `401`, `500`.
