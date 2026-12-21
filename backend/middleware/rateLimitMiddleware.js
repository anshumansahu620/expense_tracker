import { rateLimit } from 'express-rate-limit';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

/**
 * Builds an IP-based rate limiter middleware for authentication endpoints.
 */
export function createAuthRateLimiter({
    windowMs = FIFTEEN_MINUTES_MS,
    limit,
    message,
    skipSuccessfulRequests = false
}) {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        skipSuccessfulRequests,
        message: { message }
    });
}

export const registerLimiter = createAuthRateLimiter({
    limit: 10,
    message: 'Too many account registration attempts. Please try again later.'
});

export const otpVerifyLimiter = createAuthRateLimiter({
    limit: 5,
    message: 'Too many OTP verification attempts. Please try again later.'
});

export const otpResendLimiter = createAuthRateLimiter({
    limit: 5,
    message: 'Too many OTP resend requests. Please try again later.'
});

export const loginLimiter = createAuthRateLimiter({
    limit: 10,
    skipSuccessfulRequests: true,
    message: 'Too many failed login attempts. Please try again later.'
});
