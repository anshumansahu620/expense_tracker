import { describe, it, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import swaggerUi from 'swagger-ui-express';

import authMiddleware from '../middleware/authMiddleware.js';
import { createAuthRateLimiter } from '../middleware/rateLimitMiddleware.js';
import authRoutes from '../routes/authRoutes.js';
import budgetRoutes from '../routes/budgetRouter.js';
import expenseRoutes from '../routes/expenseRouter.js';
import notificationRoutes from '../routes/notificationRouter.js';
import swaggerSpec from '../config/swagger.js';
import transporter from '../config/mail.js';
import User from '../models/user.js';
import OTP from '../models/otp.js';
import BudgetModel from '../models/budget.js';
import Expense from '../models/expense.js';
import Notification from '../models/notification.js';

const TEST_SECRET = 'test-jwt-secret-key';
const VALID_USER_ID = '507f1f77bcf86cd799439011';
const VALID_BUDGET_ID = '507f1f77bcf86cd799439022';
const VALID_EXPENSE_ID = '507f1f77bcf86cd799439033';
const VALID_NOTIFICATION_ID = '507f1f77bcf86cd799439044';

function makeAuthToken(payload = { userId: VALID_USER_ID, email: 'user@example.com' }, options = {}) {
    return jwt.sign(payload, TEST_SECRET, { expiresIn: '1h', ...options });
}

function makeTestApp() {
    const app = express();
    app.use(express.json());
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));
    app.use('/api/auth', authRoutes);
    app.use('/api/budget', authMiddleware, budgetRoutes);
    app.use('/api/expense', authMiddleware, expenseRoutes);
    app.use('/api/notifications', authMiddleware, notificationRoutes);

    // Protected route solely for middleware verification
    app.get('/api/protected-ping', authMiddleware, (req, res) => {
        res.status(200).json({ user: req.user });
    });

    // Dedicated route to verify createAuthRateLimiter threshold cleanly
    const testLimiter = createAuthRateLimiter({
        windowMs: 60_000,
        limit: 2,
        message: 'Rate limit exceeded for test route'
    });
    app.get('/api/test-rate-limit', testLimiter, (_req, res) => {
        res.status(200).json({ ok: true });
    });

    return app;
}

describe('Backend APIs and Middleware', () => {
    let server;
    let baseUrl;
    let prevJwtSecret;

    const originals = {
        sendMail: transporter.sendMail,
        userFindOne: User.findOne,
        userCreate: User.create,
        otpCreate: OTP.create,
        otpFindOne: OTP.findOne,
        otpDeleteOne: OTP.deleteOne,
        otpDeleteMany: OTP.deleteMany,
        budgetCreate: BudgetModel.create,
        budgetFindOneAndUpdate: BudgetModel.findOneAndUpdate,
        budgetFind: BudgetModel.find,
        budgetFindOneAndDelete: BudgetModel.findOneAndDelete,
        expenseCreate: Expense.create,
        expenseFindOneAndUpdate: Expense.findOneAndUpdate,
        expenseFind: Expense.find,
        notificationFind: Notification.find,
        notificationFindOneAndUpdate: Notification.findOneAndUpdate,
        notificationUpdateOne: Notification.updateOne,
        notificationUpdateMany: Notification.updateMany
    };

    before(async () => {
        prevJwtSecret = process.env.JWT_SECRET;
        process.env.JWT_SECRET = TEST_SECRET;

        const app = makeTestApp();
        await new Promise((resolve) => {
            server = app.listen(0, () => {
                const { port } = server.address();
                baseUrl = `http://127.0.0.1:${port}`;
                resolve();
            });
        });
    });

    after(async () => {
        if (prevJwtSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = prevJwtSecret;
        }
        await new Promise((resolve) => server.close(resolve));
    });

    beforeEach(() => {
        transporter.sendMail = async () => ({ accepted: ['user@example.com'] });
    });

    afterEach(() => {
        transporter.sendMail = originals.sendMail;
        User.findOne = originals.userFindOne;
        User.create = originals.userCreate;
        OTP.create = originals.otpCreate;
        OTP.findOne = originals.otpFindOne;
        OTP.deleteOne = originals.otpDeleteOne;
        OTP.deleteMany = originals.otpDeleteMany;
        BudgetModel.create = originals.budgetCreate;
        BudgetModel.findOneAndUpdate = originals.budgetFindOneAndUpdate;
        BudgetModel.find = originals.budgetFind;
        BudgetModel.findOneAndDelete = originals.budgetFindOneAndDelete;
        Expense.create = originals.expenseCreate;
        Expense.findOneAndUpdate = originals.expenseFindOneAndUpdate;
        Expense.find = originals.expenseFind;
        Notification.find = originals.notificationFind;
        Notification.findOneAndUpdate = originals.notificationFindOneAndUpdate;
        Notification.updateOne = originals.notificationUpdateOne;
        Notification.updateMany = originals.notificationUpdateMany;
    });

    describe('authMiddleware', () => {
        it('returns 401 when Authorization header is missing', async () => {
            const res = await fetch(`${baseUrl}/api/protected-ping`);
            const body = await res.json();
            assert.equal(res.status, 401);
            assert.equal(body.message, 'Access denied. No token provided');
        });

        it('returns 401 when Authorization header does not use Bearer scheme', async () => {
            const res = await fetch(`${baseUrl}/api/protected-ping`, {
                headers: { Authorization: 'Basic abc123' }
            });
            const body = await res.json();
            assert.equal(res.status, 401);
            assert.equal(body.message, 'Access denied. No token provided');
        });

        it('returns 401 for an invalid token', async () => {
            const res = await fetch(`${baseUrl}/api/protected-ping`, {
                headers: { Authorization: 'Bearer not-a-valid-jwt' }
            });
            const body = await res.json();
            assert.equal(res.status, 401);
            assert.equal(body.message, 'Invalid or expired token');
        });

        it('returns 401 for an expired token', async () => {
            const expiredToken = jwt.sign(
                { userId: VALID_USER_ID, email: 'user@example.com' },
                TEST_SECRET,
                { expiresIn: -10 }
            );
            const res = await fetch(`${baseUrl}/api/protected-ping`, {
                headers: { Authorization: `Bearer ${expiredToken}` }
            });
            const body = await res.json();
            assert.equal(res.status, 401);
            assert.equal(body.message, 'Invalid or expired token');
        });

        it('passes decoded user payload to req.user for a valid token', async () => {
            const token = makeAuthToken();
            const res = await fetch(`${baseUrl}/api/protected-ping`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.user.userId, VALID_USER_ID);
            assert.equal(body.user.email, 'user@example.com');
        });
    });

    describe('Auth API (/api/auth)', () => {
        it('POST /create-account registers a new user and sends an OTP', async () => {
            let sentOtpMail = null;
            User.findOne = async () => null;
            User.create = async (doc) => ({ _id: VALID_USER_ID, ...doc });
            OTP.create = async (doc) => doc;
            transporter.sendMail = async (mail) => {
                sentOtpMail = mail;
                return { accepted: [mail.to] };
            };

            const res = await fetch(`${baseUrl}/api/auth/create-account`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: 'Test User',
                    email: 'user@example.com',
                    password: 'Password123'
                })
            });
            const body = await res.json();
            assert.equal(res.status, 201);
            assert.equal(body.message, 'User registered successfully. OTP sent to email.');
            assert.equal(sentOtpMail.to, 'user@example.com');
        });

        it('POST /create-account returns 409 when email already exists', async () => {
            User.findOne = async () => ({ _id: VALID_USER_ID, email: 'user@example.com' });

            const res = await fetch(`${baseUrl}/api/auth/create-account`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: 'Test User',
                    email: 'user@example.com',
                    password: 'Password123'
                })
            });
            const body = await res.json();
            assert.equal(res.status, 409);
            assert.equal(body.message, 'Email already exists');
        });

        it('POST /verify-otp verifies a valid unexpired OTP', async () => {
            const hashedOtp = await bcrypt.hash('123456', 4);
            let saved = false;
            let deletedId = null;

            User.findOne = async () => ({
                _id: VALID_USER_ID,
                email: 'user@example.com',
                isVerified: false,
                save: async function () {
                    saved = this.isVerified;
                }
            });
            OTP.findOne = () => ({
                sort: () => ({
                    select: async () => ({
                        _id: 'otp-1',
                        otp: hashedOtp,
                        expiresAt: new Date(Date.now() + 60_000)
                    })
                })
            });
            OTP.deleteOne = async ({ _id }) => {
                deletedId = _id;
            };

            const res = await fetch(`${baseUrl}/api/auth/verify-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'user@example.com', otp: '123456' })
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.message, 'Account verified successfully');
            assert.equal(saved, true);
            assert.equal(deletedId, 'otp-1');
        });

        it('POST /verify-otp returns 400 for invalid OTP', async () => {
            const hashedOtp = await bcrypt.hash('123456', 4);
            User.findOne = async () => ({
                _id: VALID_USER_ID,
                isVerified: false
            });
            OTP.findOne = () => ({
                sort: () => ({
                    select: async () => ({
                        _id: 'otp-1',
                        otp: hashedOtp,
                        expiresAt: new Date(Date.now() + 60_000)
                    })
                })
            });

            const res = await fetch(`${baseUrl}/api/auth/verify-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'user@example.com', otp: '999999' })
            });
            const body = await res.json();
            assert.equal(res.status, 400);
            assert.equal(body.message, 'Invalid OTP');
        });

        it('POST /resend-otp deletes old OTPs and sends a fresh OTP', async () => {
            let clearedUser = null;
            let sent = false;
            User.findOne = async () => ({
                _id: VALID_USER_ID,
                email: 'user@example.com',
                isVerified: false
            });
            OTP.deleteMany = async ({ user }) => {
                clearedUser = user;
            };
            OTP.create = async (doc) => doc;
            transporter.sendMail = async () => {
                sent = true;
            };

            const res = await fetch(`${baseUrl}/api/auth/resend-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'user@example.com' })
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.message, 'OTP resent successfully');
            assert.equal(clearedUser, VALID_USER_ID);
            assert.equal(sent, true);
        });

        it('POST /login rejects unverified user with 403', async () => {
            User.findOne = () => ({
                select: async () => ({
                    _id: VALID_USER_ID,
                    email: 'user@example.com',
                    isVerified: false
                })
            });

            const res = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'user@example.com', password: 'Password123' })
            });
            const body = await res.json();
            assert.equal(res.status, 403);
            assert.equal(body.message, 'Please verify your account first');
        });

        it('POST /login returns JWT and user summary for valid verified credentials', async () => {
            User.findOne = () => ({
                select: async () => ({
                    _id: VALID_USER_ID,
                    name: 'Test User',
                    email: 'user@example.com',
                    isVerified: true,
                    comparePassword: async (pwd) => pwd === 'Password123'
                })
            });

            const res = await fetch(`${baseUrl}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: 'user@example.com', password: 'Password123' })
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.message, 'Login successful');
            assert.ok(body.token);
            assert.equal(body.user.email, 'user@example.com');
        });
    });

    describe('Auth Rate Limiting', () => {
        it('createAuthRateLimiter blocks requests with 429 once limit is exceeded', async () => {
            const r1 = await fetch(`${baseUrl}/api/test-rate-limit`);
            const r2 = await fetch(`${baseUrl}/api/test-rate-limit`);
            const r3 = await fetch(`${baseUrl}/api/test-rate-limit`);
            const body3 = await r3.json();

            assert.equal(r1.status, 200);
            assert.equal(r2.status, 200);
            assert.equal(r3.status, 429);
            assert.equal(body3.message, 'Rate limit exceeded for test route');
            assert.ok(r3.headers.get('retry-after'));
            assert.ok(r3.headers.get('ratelimit'));
        });

        it('POST /api/auth/verify-otp enforces otpVerifyLimiter and returns 429 after 5 attempts', async () => {
            User.findOne = async () => null;

            let limitedResponse = null;
            for (let i = 0; i < 6; i += 1) {
                const res = await fetch(`${baseUrl}/api/auth/verify-otp`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: 'user@example.com', otp: '000000' })
                });
                if (res.status === 429) {
                    limitedResponse = { status: res.status, body: await res.json() };
                    break;
                }
            }

            assert.ok(limitedResponse);
            assert.equal(limitedResponse.status, 429);
            assert.equal(
                limitedResponse.body.message,
                'Too many OTP verification attempts. Please try again later.'
            );
        });
    });

    describe('Budget API (/api/budget)', () => {
        it('rejects unauthenticated requests with 401', async () => {
            const res = await fetch(`${baseUrl}/api/budget/budget/month?month=12&year=2026`);
            assert.equal(res.status, 401);
        });

        it('POST /api/budget/budget returns 400 when fields are missing', async () => {
            const res = await fetch(`${baseUrl}/api/budget/budget`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${makeAuthToken()}`
                },
                body: JSON.stringify({ budget: 1000 })
            });
            assert.equal(res.status, 400);
        });

        it('POST /api/budget/budget creates a budget with authenticated user ID', async () => {
            let createdDoc = null;
            BudgetModel.create = async (doc) => {
                createdDoc = doc;
                return { _id: VALID_BUDGET_ID, ...doc };
            };

            const res = await fetch(`${baseUrl}/api/budget/budget`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${makeAuthToken()}`
                },
                body: JSON.stringify({
                    budget: 1500,
                    month: 12,
                    year: 2026
                })
            });
            const body = await res.json();
            assert.equal(res.status, 201);
            assert.equal(createdDoc.user, VALID_USER_ID);
            assert.equal(createdDoc.month, 12);
            assert.equal(createdDoc.year, 2026);
            assert.equal(body.budget.budget, 1500);
            assert.equal(body.budget.month, 12);
            assert.equal(body.budget.year, 2026);
        });

        it('POST /api/budget/budget returns 400 for invalid month or year', async () => {
            const res = await fetch(`${baseUrl}/api/budget/budget`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${makeAuthToken()}`
                },
                body: JSON.stringify({
                    budget: 1500,
                    month: 13,
                    year: 2026
                })
            });
            assert.equal(res.status, 400);
        });

        it('GET /api/budget/budget/month returns budgets for valid month and year', async () => {
            let capturedQuery = null;
            BudgetModel.find = async (query) => {
                capturedQuery = query;
                return [{ _id: VALID_BUDGET_ID, budget: 1500, month: 12, year: 2026, user: VALID_USER_ID }];
            };

            const res = await fetch(`${baseUrl}/api/budget/budget/month?month=12&year=2026`, {
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(capturedQuery.user, VALID_USER_ID);
            assert.equal(capturedQuery.month, 12);
            assert.equal(capturedQuery.year, 2026);
            assert.equal(body.count, 1);
        });

        it('PUT /api/budget/:id updates the budget', async () => {
            BudgetModel.findOneAndUpdate = async (filter, update) => ({
                _id: filter._id,
                user: filter.user,
                ...update.$set
            });

            const res = await fetch(`${baseUrl}/api/budget/${VALID_BUDGET_ID}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${makeAuthToken()}`
                },
                body: JSON.stringify({
                    budget: 2000,
                    month: 12,
                    year: 2026
                })
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.budget.budget, 2000);
            assert.equal(body.budget.month, 12);
            assert.equal(body.budget.year, 2026);
        });

        it('DELETE /api/budget/:id deletes the budget and returns 200', async () => {
            BudgetModel.findOneAndDelete = async () => ({ _id: VALID_BUDGET_ID });
            BudgetModel.find = async () => [{ _id: VALID_BUDGET_ID }];

            const res = await fetch(`${baseUrl}/api/budget/${VALID_BUDGET_ID}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${makeAuthToken()}` },
                signal: AbortSignal.timeout(1500)
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.message, 'Budget Deleted Successfully');
        });
    });

    describe('Expense APIs (/api/expense)', () => {
        it('POST /api/expense creates an expense with authenticated user ID', async () => {
            let createdDoc = null;
            Expense.create = async (doc) => {
                createdDoc = doc;
                return { _id: VALID_EXPENSE_ID, createdAt: new Date('2026-12-10T10:00:00.000Z'), ...doc };
            };
            Expense.find = () => ({ select: async () => [{ price: 45 }] });
            BudgetModel.find = () => ({ select: async () => [] });

            const res = await fetch(`${baseUrl}/api/expense`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${makeAuthToken()}`
                },
                body: JSON.stringify({ price: 45, title: 'Groceries', note: 'Weekly run' })
            });
            const body = await res.json();
            assert.equal(res.status, 201);
            assert.equal(createdDoc.user, VALID_USER_ID);
            assert.equal(body.expense.price, 45);
            assert.equal(body.notification, undefined);
        });

        it('POST /api/expense creates a threshold notification when monthly budget consumption reaches 70%', async () => {
            let upsertedFilter = null;
            let upsertedUpdate = null;
            Expense.create = async (doc) => ({
                _id: VALID_EXPENSE_ID,
                createdAt: new Date('2026-12-10T10:00:00.000Z'),
                ...doc
            });
            Expense.find = () => ({ select: async () => [{ price: 750 }] });
            BudgetModel.find = () => ({ select: async () => [{ budget: 1000 }] });
            Notification.updateOne = async (filter, update) => {
                upsertedFilter = filter;
                upsertedUpdate = update;
                return { upsertedCount: 1 };
            };

            const res = await fetch(`${baseUrl}/api/expense`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${makeAuthToken()}`
                },
                body: JSON.stringify({ price: 750, title: 'Rent' })
            });
            const body = await res.json();

            assert.equal(res.status, 201);
            assert.equal(upsertedFilter.user, VALID_USER_ID);
            assert.equal(upsertedFilter.month, 12);
            assert.equal(upsertedFilter.year, 2026);
            assert.equal(upsertedFilter.threshold, 70);
            assert.equal(upsertedUpdate.$setOnInsert.threshold, 70);
            assert.equal(body.notification.threshold, 70);
            assert.equal(body.notification.message, '70% of your monthly budget has been consumed.');
        });

        it('PUT /api/expense/:id rejects invalid ObjectId with 400', async () => {
            const res = await fetch(`${baseUrl}/api/expense/not-an-id`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${makeAuthToken()}`
                },
                body: JSON.stringify({ price: 50 })
            });
            const body = await res.json();
            assert.equal(res.status, 400);
            assert.equal(body.message, 'Invalid expense ID');
        });

        it('PUT /api/expense/:id updates matching expense and returns 200', async () => {
            Expense.findOneAndUpdate = async (filter, update) => ({
                _id: filter._id,
                user: filter.user,
                title: 'Groceries',
                createdAt: new Date('2026-12-10T10:00:00.000Z'),
                ...update.$set
            });
            Expense.find = () => ({ select: async () => [{ price: 99 }] });
            BudgetModel.find = () => ({ select: async () => [] });

            const res = await fetch(`${baseUrl}/api/expense/${VALID_EXPENSE_ID}`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${makeAuthToken()}`
                },
                body: JSON.stringify({ price: 99, note: 'Updated' })
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.expense.price, 99);
            assert.equal(body.expense.note, 'Updated');
        });

        it('GET /api/expense/month returns monthly expenses filtered by timestamp', async () => {
            Expense.find = () => ({
                sort: async () => [
                    { _id: VALID_EXPENSE_ID, price: 120, title: 'Rent' },
                    { _id: '507f1f77bcf86cd799439034', price: 30, title: 'Coffee' }
                ]
            });

            const res = await fetch(`${baseUrl}/api/expense/month?timestamp=2026-12-10T05:00:00.000Z`, {
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.month, 12);
            assert.equal(body.year, 2026);
            assert.equal(body.count, 2);
            assert.equal(body.totalAmount, 150);
        });

        it('GET /api/expense/month/compare compares total monthly expenses against monthly budget', async () => {
            let capturedBudgetQuery = null;
            Expense.find = () => ({
                select: async () => [{ price: 400 }, { price: 250 }]
            });
            BudgetModel.find = (query) => {
                capturedBudgetQuery = query;
                return {
                    select: async () => [{ budget: 1000 }]
                };
            };

            const res = await fetch(`${baseUrl}/api/expense/month/compare?month=12&year=2026`, {
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(capturedBudgetQuery.user, VALID_USER_ID);
            assert.equal(capturedBudgetQuery.month, 12);
            assert.equal(capturedBudgetQuery.year, 2026);
            assert.equal(body.totalExpenses, 650);
            assert.equal(body.totalBudget, 1000);
            assert.equal(body.remainingBudget, 350);
            assert.equal(body.percentageUsed, 65);
            assert.equal(body.status, 'within_budget');
        });

        it('GET /api/expense/range/:from/:to returns expenses for the authenticated user across inclusive date boundaries', async () => {
            let capturedQuery = null;
            Expense.find = (query) => {
                capturedQuery = query;
                return {
                    sort: async () => [
                        { _id: VALID_EXPENSE_ID, price: 200, title: 'Utilities' },
                        { _id: '507f1f77bcf86cd799439035', price: 50, title: 'Snacks' }
                    ]
                };
            };

            const res = await fetch(`${baseUrl}/api/expense/range/2026-12-01/2026-12-14`, {
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            const body = await res.json();

            assert.equal(res.status, 200);
            assert.equal(capturedQuery.user, VALID_USER_ID);
            assert.equal(capturedQuery.createdAt.$gte.toISOString(), '2026-12-01T00:00:00.000Z');
            assert.equal(capturedQuery.createdAt.$lte.toISOString(), '2026-12-14T23:59:59.999Z');
            assert.equal(body.count, 2);
            assert.equal(body.totalAmount, 250);
            assert.equal(body.expenses.length, 2);
        });

        it('GET /api/expense/range/:from/:to returns 400 for invalid or reversed date ranges', async () => {
            const invalidRes = await fetch(`${baseUrl}/api/expense/range/not-a-date/2026-12-14`, {
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            assert.equal(invalidRes.status, 400);

            const reversedRes = await fetch(`${baseUrl}/api/expense/range/2026-12-20/2026-12-10`, {
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            assert.equal(reversedRes.status, 400);
        });
    });

    describe('Notification APIs (/api/notifications)', () => {
        it('GET /api/notifications returns notifications and unreadCount', async () => {
            Notification.find = () => ({
                sort: async () => [
                    { _id: VALID_NOTIFICATION_ID, threshold: 70, message: '70% of your monthly budget has been consumed.', read: false },
                    { _id: '507f1f77bcf86cd799439045', threshold: 50, message: '50% of your monthly budget has been consumed.', read: true }
                ]
            });

            const res = await fetch(`${baseUrl}/api/notifications`, {
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.count, 2);
            assert.equal(body.unreadCount, 1);
        });

        it('PUT /api/notifications/:id/read marks a notification as read', async () => {
            Notification.findOneAndUpdate = async (filter) => ({
                _id: filter._id,
                user: filter.user,
                read: true
            });

            const res = await fetch(`${baseUrl}/api/notifications/${VALID_NOTIFICATION_ID}/read`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(body.notification.read, true);
        });

        it('PUT /api/notifications/read-all marks all unread notifications as read', async () => {
            let capturedFilter = null;
            Notification.updateMany = async (filter) => {
                capturedFilter = filter;
                return { modifiedCount: 2 };
            };

            const res = await fetch(`${baseUrl}/api/notifications/read-all`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${makeAuthToken()}` }
            });
            const body = await res.json();
            assert.equal(res.status, 200);
            assert.equal(capturedFilter.user, VALID_USER_ID);
            assert.equal(capturedFilter.read, false);
            assert.equal(body.message, 'All notifications marked as read');
        });
    });

    describe('Swagger Docs (/api-docs)', () => {
        it('serves Swagger UI and OpenAPI JSON spec', async () => {
            const uiRes = await fetch(`${baseUrl}/api-docs/`);
            const specRes = await fetch(`${baseUrl}/api-docs.json`);
            const spec = await specRes.json();

            assert.equal(uiRes.status, 200);
            assert.equal(specRes.status, 200);
            assert.equal(spec.openapi, '3.0.0');
            assert.ok(spec.paths['/api/auth/login']);
            assert.ok(spec.paths['/api/auth/login']?.post?.responses?.['429']);
            assert.ok(spec.paths['/api/auth/verify-otp']?.post?.responses?.['429']);
            assert.ok(spec.paths['/api/budget/budget']);
            assert.ok(spec.paths['/api/expense']?.post);
            assert.ok(spec.paths['/api/expense/{id}']?.put);
            assert.ok(spec.paths['/api/expense/month']?.get);
            assert.ok(spec.paths['/api/expense/month/compare']?.get);
            assert.ok(spec.components?.schemas?.ExpenseInput);
            assert.ok(spec.components?.schemas?.MonthlyComparisonResponse);
        });
    });
});
