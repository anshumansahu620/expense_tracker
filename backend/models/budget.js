import mongoose from "mongoose";


const budgetSchema = new mongoose.Schema({
    budget: {
        type: Number,
        required: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    month: {
        type: Number,
        required: true,
        min: 1,
        max: 12
    },
    year: {
        type: Number,
        required: true,
        min: 1
    }
}, { timestamps: true });

budgetSchema.index({ user: 1, year: 1, month: 1 });

export default mongoose.model('BudgetModel', budgetSchema);




