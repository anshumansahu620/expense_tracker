import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },

    otp: {
        type: String,
        required: true,
        select: false
    },

    expiresAt: {
        type: Date,
        required: true
    },

    verified: {
        type: Boolean,
        default: false
    }

}, { timestamps: true });

// Automatically delete expired OTP documents
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 600 });

// Find OTPs belonging to a user efficiently
otpSchema.index({ user: 1 });

export default mongoose.model('OTP', otpSchema);





