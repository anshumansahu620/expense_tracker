
import Notification from "../models/notification.js";

export const checkAndCreateNotification = async (
    userId,
    month,
    year,
    percentageUsed
) => {
    try {
        // No budget configured
        if (percentageUsed === null || percentageUsed === undefined) {
            return null;
        }

        const thresholds = [50, 70, 90, 100];

        // Find only the highest threshold reached
        const crossedThreshold = thresholds
            .filter(threshold => percentageUsed >= threshold)
            .pop();

        if (!crossedThreshold) {
            return null;
        }

        const message = `${crossedThreshold}% of your monthly budget has been consumed.`;

        const result = await Notification.updateOne(
            {
                user: userId,
                month,
                year,
                threshold: crossedThreshold
            },
            {
                $setOnInsert: {
                    user: userId,
                    month,
                    year,
                    threshold: crossedThreshold,
                    message,
                    read: false
                }
            },
            {
                upsert: true
            }
        );

        // Return newly created notification details when a threshold is crossed for the first time
        if (result.upsertedCount > 0) {
            return {
                created: true,
                month,
                year,
                threshold: crossedThreshold,
                message
            };
        }

        return null;

    } catch (error) {
        if (error.code === 11000) {
            return null;
        }

        console.error("Notification error:", error.message);
        throw error;
    }
};
