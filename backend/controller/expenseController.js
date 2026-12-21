
import mongoose from 'mongoose';
import Expense from '../models/expense.js';
import BudgetModel from '../models/budget.js';

import { checkAndCreateNotification } from '../utils/notificationCheck.js';

/**
 * Resolves UTC month boundaries from either `?timestamp=` or `?month=&year=`.
 * 
 * 
 */


function resolveMonthRange({ month, year, timestamp }) {
    let resolvedYear;
    let resolvedMonth;

    if (timestamp !== undefined) {
        const raw = String(timestamp).trim();
        const parsedDate = new Date(/^-?\d+$/.test(raw) ? Number(raw) : raw);
        if (Number.isNaN(parsedDate.getTime())) {
            return { error: 'Invalid timestamp' };
        }
        resolvedYear = parsedDate.getUTCFullYear();
        resolvedMonth = parsedDate.getUTCMonth() + 1;
    } else {
        resolvedMonth = Number(month);
        resolvedYear = Number(year);
        if (
            !Number.isInteger(resolvedMonth) ||
            resolvedMonth < 1 ||
            resolvedMonth > 12 ||
            !Number.isInteger(resolvedYear) ||
            resolvedYear < 1
        ) {
            return { error: 'Valid month (1-12) and year are required' };
        }
    }

    return {
        month: resolvedMonth,
        year: resolvedYear,
        startOfMonth: new Date(Date.UTC(resolvedYear, resolvedMonth - 1, 1)),
        startOfNextMonth: new Date(Date.UTC(resolvedYear, resolvedMonth, 1))
    };
}

async function calculateMonthlyComparison(userId, month, year) {
    const startOfMonth = new Date(Date.UTC(year, month - 1, 1));
    const startOfNextMonth = new Date(Date.UTC(year, month, 1));

    const [expenses, budgets] = await Promise.all([
        Expense.find({
            user: userId,
            createdAt: {
                $gte: startOfMonth,
                $lt: startOfNextMonth
            }
        }).select('price'),
        BudgetModel.find({
            user: userId,
            month,
            year
        }).select('budget')
    ]);

    const totalExpenses = expenses.reduce((sum, item) => sum + item.price, 0);
    const totalBudget = budgets.reduce((sum, item) => sum + item.budget, 0);
    const hasBudget = budgets.length > 0;
    const remainingBudget = totalBudget - totalExpenses;
    const overspentAmount = totalExpenses > totalBudget ? totalExpenses - totalBudget : 0;
    const percentageUsed = totalBudget > 0
        ? Number(((totalExpenses / totalBudget) * 100).toFixed(2))
        : null;

    let status = 'within_budget';
    if (!hasBudget) {
        status = 'no_budget';
    } else if (totalExpenses > totalBudget) {
        status = 'over_budget';
    } else if (totalExpenses === totalBudget) {
        status = 'on_limit';
    }

    return {
        month,
        year,
        expenseCount: expenses.length,
        totalExpenses,
        budgetCount: budgets.length,
        totalBudget,
        remainingBudget,
        overspentAmount,
        percentageUsed,
        status
    };
}

async function triggerBudgetNotification(userId, referenceDate) {
    try {
        const date = referenceDate ? new Date(referenceDate) : new Date();
        const month = date.getUTCMonth() + 1;
        const year = date.getUTCFullYear();
        const comparison = await calculateMonthlyComparison(userId, month, year);
        return await checkAndCreateNotification(userId, month, year, comparison.percentageUsed);
    } catch (error) {
        console.error('Budget notification check failed:', error.message);
        return null;
    }
}

// @desc Create a new expense
// @route POST /api/expenses
// @access Private

export const createExpense = async (req, res) => {
    try {
        const userId = req.user?.userId || req.user?._id;

        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const { price, title, note } = req.body;

        if (!title || price === undefined || Number(price) <= 0) {
            return res.status(400).json({
                message: 'Valid title and price are required'
            });
        }

        const newExpense = await Expense.create({
            user: userId,
            price: Number(price),
            title,
            note
        });

        const notification = await triggerBudgetNotification(userId, newExpense.createdAt);

        return res.status(201).json({
            message: 'Expense added successfully',
            expense: newExpense,
            ...(notification ? { notification } : {})
        });

    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

// @desc Update an existing expense
// @route PUT /api/expense/:id
// @access Private

export const EditExpense = async (req, res) => {
    try {
        const userId = req.user?.userId || req.user?._id;
        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: 'Invalid expense ID'
            });
        }

        const { price, title, note } = req.body;
        const updates = {};

        if (price !== undefined) {
            if (Number.isNaN(Number(price)) || Number(price) <= 0) {
                return res.status(400).json({
                    message: 'Price must be greater than zero'
                });
            }
            updates.price = Number(price);
        }

        if (title !== undefined) {
            if (!String(title).trim()) {
                return res.status(400).json({
                    message: 'Title cannot be empty'
                });
            }
            updates.title = String(title).trim();
        }

        if (note !== undefined) {
            updates.note = note;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: 'At least one field (price, title, or note) is required to update'
            });
        }

        const updatedExpense = await Expense.findOneAndUpdate(
            { _id: id, user: userId },
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedExpense) {
            return res.status(404).json({
                message: 'Expense not found'
            });
        }

        const notification = updates.price !== undefined
            ? await triggerBudgetNotification(userId, updatedExpense.createdAt)
            : null;

        return res.status(200).json({
            message: 'Expense updated successfully',
            expense: updatedExpense,
            ...(notification ? { notification } : {})
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

// @desc Get all expenses for a month using createdAt timestamp
// @route GET /api/expense/month?month=12&year=2026 (or ?timestamp=...)
// @access Private

export const getMonthlyExpenses = async (req, res) => {
    try {
        const userId = req.user?.userId || req.user?._id;
        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const range = resolveMonthRange(req.query);
        if (range.error) {
            return res.status(400).json({
                message: range.error
            });
        }

        const { month, year, startOfMonth, startOfNextMonth } = range;

        const expenses = await Expense.find({
            user: userId,
            createdAt: {
                $gte: startOfMonth,
                $lt: startOfNextMonth
            }
        }).sort({ createdAt: -1 });

        const totalAmount = expenses.reduce((sum, item) => sum + item.price, 0);

        return res.status(200).json({
            month,
            year,
            count: expenses.length,
            totalAmount,
            expenses
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

// @desc Calculate total expenses in a month and compare with the monthly budget
// @route GET /api/expense/month/compare?month=12&year=2026 (or ?timestamp=...)
// @access Private

export const compareMonthlyExpensesWithBudget = async (req, res) => {
    try {
        const userId = req.user?.userId || req.user?._id;
        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const range = resolveMonthRange(req.query);
        if (range.error) {
            return res.status(400).json({
                message: range.error
            });
        }

        const { month, year } = range;
        const comparison = await calculateMonthlyComparison(userId, month, year);

        return res.status(200).json(comparison);
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

function parseRangeBoundary(value, isEnd) {
    const raw = String(value || '').trim();
    if (!raw) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        return new Date(`${raw}T${isEnd ? '23:59:59.999Z' : '00:00:00.000Z'}`);
    }
    const parsed = new Date(/^-?\d+$/.test(raw) ? Number(raw) : raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// @desc Get expenses within a date range
// @route GET /api/expense/range/:from/:to
// @access Private

export const inExpenseRangeOfMonths = async (req, res) => {
    try {
        const userId = req.user?.userId || req.user?._id;
        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const { from, to } = req.params;
        const fromDate = parseRangeBoundary(from, false);
        const toDate = parseRangeBoundary(to, true);

        if (!fromDate || !toDate) {
            return res.status(400).json({
                message: 'Valid from and to dates are required'
            });
        }

        if (fromDate > toDate) {
            return res.status(400).json({
                message: 'Start date must be on or before end date'
            });
        }

        const expenses = await Expense.find({
            user: userId,
            createdAt: {
                $gte: fromDate,
                $lte: toDate
            }
        }).sort({ createdAt: -1 });

        const totalAmount = expenses.reduce((sum, item) => sum + item.price, 0);

        return res.status(200).json({
            message: 'Expenses fetched successfully',
            from: fromDate.toISOString(),
            to: toDate.toISOString(),
            count: expenses.length,
            totalAmount,
            expenses
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};