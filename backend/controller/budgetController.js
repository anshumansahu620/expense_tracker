import mongoose from 'mongoose';
import BudgetModel from '../models/budget.js';
import expense from '../models/expense.js';

function getAuthenticatedUserId(req) {
    return req.user?.userId || req.user?._id;
}

function parsePositiveInteger(value) {
    if (typeof value === 'boolean' || value === null || value === undefined || String(value).trim() === '') {
        return NaN;
    }
    const parsed = Number(value);
    return Number.isInteger(parsed) ? parsed : NaN;
}



function validateMonthYear(month, year) {
    const monthNum = parsePositiveInteger(month);
    const yearNum = parsePositiveInteger(year);

    if (
        Number.isNaN(monthNum) ||
        monthNum < 1 ||
        monthNum > 12 ||
        Number.isNaN(yearNum) ||
        yearNum < 1
    ) {
        return { error: 'Valid month (1-12) and year are required' };
    }

    return { month: monthNum, year: yearNum };
}

export const setBudget = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const { budget, month, year } = req.body;

        if (budget === undefined || budget === null || month === undefined || year === undefined) {
            return res.status(400).json({
                message: 'Budget, month and year are required'
            });
        }

        if (Number.isNaN(Number(budget)) || Number(budget) <= 0) {
            return res.status(400).json({
                message: 'Budget must be greater than zero'
            });
        }

        const parsedPeriod = validateMonthYear(month, year);
        if (parsedPeriod.error) {
            return res.status(400).json({
                message: parsedPeriod.error
            });
        }

        const newBudget = await BudgetModel.create({
            budget: Number(budget),
            month: parsedPeriod.month,
            year: parsedPeriod.year,
            user: userId
        });

        return res.status(201).json({
            message: 'Budget added successfully',
            budget: newBudget
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

export const EditBudget = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: 'Invalid budget ID'
            });
        }

        const { budget, month, year } = req.body;
        const updates = {};

        if (budget !== undefined) {
            if (Number.isNaN(Number(budget)) || Number(budget) <= 0) {
                return res.status(400).json({
                    message: 'Budget must be greater than zero'
                });
            }
            updates.budget = Number(budget);
        }

        if (month !== undefined) {
            const monthNum = parsePositiveInteger(month);
            if (Number.isNaN(monthNum) || monthNum < 1 || monthNum > 12) {
                return res.status(400).json({
                    message: 'Month must be an integer between 1 and 12'
                });
            }
            updates.month = monthNum;
        }

        if (year !== undefined) {
            const yearNum = parsePositiveInteger(year);
            if (Number.isNaN(yearNum) || yearNum < 1) {
                return res.status(400).json({
                    message: 'Year must be a valid positive integer'
                });
            }
            updates.year = yearNum;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: 'At least one field (budget, month, or year) is required to update'
            });
        }

        const updatedBudget = await BudgetModel.findOneAndUpdate(
            {
                _id: id,
                user: userId
            },
            {
                $set: updates
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedBudget) {
            return res.status(404).json({
                message: 'Budget not found'
            });
        }

        return res.status(200).json({
            message: 'Budget updated successfully',
            budget: updatedBudget
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

export const DeleteBudget = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                message: 'Invalid budget ID'
            });
        }

        const deletedBudget = await BudgetModel.findOneAndDelete({
            _id: id,
            user: userId
        });

        if (!deletedBudget) {
            return res.status(404).json({
                message: 'Budget not found'
            });
        }

        return res.status(200).json({
            message: 'Budget Deleted Successfully'
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

export const ThisMonthBudget = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);

        if (!userId) {
            return res.status(401).json({
                message: 'User not authenticated'
            });
        }

        const parsedPeriod = validateMonthYear(req.query.month, req.query.year);
        if (parsedPeriod.error) {
            return res.status(400).json({
                message: parsedPeriod.error
            });
        }

        const budgets = await BudgetModel.find({
            user: userId,
            month: parsedPeriod.month,
            year: parsedPeriod.year
        });

        return res.status(200).json({
            count: budgets.length,
            budgets
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};



//budget from monthA to monthB
//verify the user 
//find budget of all the months between them 
//sum it up res



const middleware=(req,res,next)=>{
    const url=req.url
    cons
    console.log(url);

}
