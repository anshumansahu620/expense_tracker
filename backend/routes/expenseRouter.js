import express from 'express';

import {
    createExpense,
    EditExpense,
    getMonthlyExpenses,
    compareMonthlyExpensesWithBudget,
    inExpenseRangeOfMonths
} from '../controller/expenseController.js';




const router = express.Router();

/**
 * @swagger
 * /api/expense:
 *   post:
 *     summary: Create a new expense
 *     tags: [Expense]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ExpenseInput'
 *     responses:
 *       201:
 *         description: Expense added successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ExpenseResponse'
 *       400:
 *         description: Valid title and price are required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/', createExpense);

/**
 * @swagger
 * /api/expense/month:
 *   get:
 *     summary: Get all expenses for a month using createdAt timestamp
 *     description: Provide either month + year OR a timestamp (ISO-8601 date string or Unix ms).
 *     tags: [Expense]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 12
 *           example: 12
 *         description: Month number (1-12), required when timestamp is omitted
 *       - in: query
 *         name: year
 *         required: false
 *         schema:
 *           type: integer
 *           example: 2026
 *         description: Four-digit year, required when timestamp is omitted
 *       - in: query
 *         name: timestamp
 *         required: false
 *         schema:
 *           type: string
 *           example: '2026-12-10T00:00:00.000Z'
 *         description: ISO-8601 timestamp or Unix millisecond timestamp
 *     responses:
 *       200:
 *         description: Monthly expenses retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MonthlyExpensesResponse'
 *       400:
 *         description: Invalid month, year, or timestamp
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/month' , getMonthlyExpenses);

/**
 * @swagger
 * /api/expense/month/compare:
 *   get:
 *     summary: Calculate total monthly expenses and compare against monthly budget
 *     description: Provide either month + year OR a timestamp (ISO-8601 date string or Unix ms).
 *     tags: [Expense]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: month
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 12
 *           example: 12
 *         description: Month number (1-12), required when timestamp is omitted
 *       - in: query
 *         name: year
 *         required: false
 *         schema:
 *           type: integer
 *           example: 2026
 *         description: Four-digit year, required when timestamp is omitted
 *       - in: query
 *         name: timestamp
 *         required: false
 *         schema:
 *           type: string
 *           example: '2026-12-10T00:00:00.000Z'
 *         description: ISO-8601 timestamp or Unix millisecond timestamp
 *     responses:
 *       200:
 *         description: Monthly expense and budget comparison retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MonthlyComparisonResponse'
 *       400:
 *         description: Invalid month, year, or timestamp
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/month/compare', compareMonthlyExpensesWithBudget);

/**
 * @swagger
 * /api/expense/{id}:
 *   put:
 *     summary: Update an existing expense by ID
 *     tags: [Expense]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Expense ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ExpenseUpdateInput'
 *     responses:
 *       200:
 *         description: Expense updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ExpenseResponse'
 *       400:
 *         description: Invalid expense ID or invalid update fields
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Expense not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.put('/:id', EditExpense);
/**
 * @swagger
 * /api/expense/range/{from}/{to}:
 *   get:
 *     summary: Get all expenses within a date range
 *     tags: [Expense]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: from
 *         required: true
 *         schema:
 *           type: string
 *           example: '2026-12-01'
 *         description: Start date (YYYY-MM-DD or ISO-8601)
 *       - in: path
 *         name: to
 *         required: true
 *         schema:
 *           type: string
 *           example: '2026-12-31'
 *         description: End date (YYYY-MM-DD or ISO-8601)
 *     responses:
 *       200:
 *         description: Expenses fetched successfully
 *       400:
 *         description: Invalid date range
 *       401:
 *         description: Unauthorized
 */
router.get('/range/:from/:to', inExpenseRangeOfMonths);

export default router;
