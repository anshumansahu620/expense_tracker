import mongoose from 'mongoose';
import Notification from '../models/notification.js';

function getAuthenticatedUserId(req) {
    return req.user?.userId || req.user?._id;
}

// @desc Get notifications for authenticated user
// @route GET /api/notifications
// @access Private
export const getNotifications = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        const query = { user: userId };
        const { month, year, unreadOnly } = req.query;

        if (month !== undefined) {
            const parsedMonth = Number(month);
            if (!Number.isInteger(parsedMonth) || parsedMonth < 1 || parsedMonth > 12) {
                return res.status(400).json({ message: 'Valid month (1-12) is required' });
            }
            query.month = parsedMonth;
        }

        if (year !== undefined) {
            const parsedYear = Number(year);
            if (!Number.isInteger(parsedYear) || parsedYear < 1) {
                return res.status(400).json({ message: 'Valid year is required' });
            }
            query.year = parsedYear;
        }

        if (unreadOnly === 'true') {
            query.read = false;
        }

        const notifications = await Notification.find(query).sort({ createdAt: -1 });
        const unreadCount = notifications.filter((item) => !item.read).length;

        return res.status(200).json({
            count: notifications.length,
            unreadCount,
            notifications
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

// @desc Mark a single notification as read
// @route PUT /api/notifications/:id/read
// @access Private
export const markNotificationRead = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'Invalid notification ID' });
        }

        const notification = await Notification.findOneAndUpdate(
            { _id: id, user: userId },
            { $set: { read: true } },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({ message: 'Notification not found' });
        }

        return res.status(200).json({
            message: 'Notification marked as read',
            notification
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};

// @desc Mark all notifications as read for authenticated user
// @route PUT /api/notifications/read-all
// @access Private
export const markAllNotificationsRead = async (req, res) => {
    try {
        const userId = getAuthenticatedUserId(req);
        if (!userId) {
            return res.status(401).json({ message: 'User not authenticated' });
        }

        await Notification.updateMany(
            { user: userId, read: false },
            { $set: { read: true } }
        );

        return res.status(200).json({
            message: 'All notifications marked as read'
        });
    } catch (error) {
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        });
    }
};
