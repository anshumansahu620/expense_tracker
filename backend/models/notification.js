import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    month: {
        type: Number,
        required: true
    },

    year: {
        type: Number,
        required: true
    },

    threshold: {
        type: Number,
        required: true
    },

    message: {
        type: String,
        required: true
    },

    read: {
        type: Boolean,
        default: false
    }
}, { timestamps: true });

// Prevent duplicate notifications
notificationSchema.index(
    {
        user: 1,
        month: 1,
        year: 1,
        threshold: 1
    },
    { unique: true }
);

export default mongoose.model("Notification", notificationSchema);