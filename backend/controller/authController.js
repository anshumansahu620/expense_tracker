import User from '../models/user.js';
import OTP from '../models/otp.js';
import bcrypt from 'bcryptjs';
import generateOTP from '../config/otp-generator.js';
import sendOTP from '../utils/optSender.js';
import jwt from 'jsonwebtoken';

const OTP_TTL_MS = 5 * 60 * 1000;


async function issueAndSendOTP(userId, email) {
    const generatedOTP = generateOTP();
    const hashedOTP = await bcrypt.hash(generatedOTP, 10);

    await OTP.create({
        user: userId,
        otp: hashedOTP,
        expiresAt: new Date(Date.now() + OTP_TTL_MS)
    });

    await sendOTP(email, generatedOTP);
}


export const createAccount = async (req, res) => {
    try {
        const { name, username, email, password } = req.body;
        const resolvedName = name || username;

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        const newUser = await User.create({
            name: resolvedName,
            email,
            password
        });

        await issueAndSendOTP(newUser._id, email);

        return res.status(201).json({
            message: 'User registered successfully. OTP sent to email.'
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

/**
 * Verifies the latest unexpired OTP for an unverified user account.
 */
export const verifyOTP = async (req, res) => {
    try {
        const { email, otp } = req.body;

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        if (user.isVerified) {
            return res.status(400).json({
                message: 'Account already verified'
            });
        }

        const lastOtp = await OTP.findOne({ user: user._id })
            .sort({ createdAt: -1 })
            .select('+otp');

        if (!lastOtp) {
            return res.status(404).json({
                message: 'OTP not found. Request a new OTP.'
            });
        }

        if (lastOtp.expiresAt < new Date()) {
            await OTP.deleteOne({ _id: lastOtp._id });
            return res.status(400).json({
                message: 'OTP expired'
            });
        }

        const isValid = await bcrypt.compare(String(otp), lastOtp.otp);
        if (!isValid) {
            return res.status(400).json({
                message: 'Invalid OTP'
            });
        }

        user.isVerified = true;
        await user.save();
        await OTP.deleteOne({ _id: lastOtp._id });

        return res.status(200).json({
            message: 'Account verified successfully'
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

/**
 * Issues and emails a fresh OTP for an existing unverified account.
 */
export const resendOTP = async (req, res) => {
    try {
        const { email } = req.body;

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        if (user.isVerified) {
            return res.status(400).json({
                message: 'Account already verified'
            });
        }

        await OTP.deleteMany({ user: user._id });
        await issueAndSendOTP(user._id, email);

        return res.status(200).json({
            message: 'OTP resent successfully'
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};


export const login = async (req, res) => {
    try {
        const { email, username, password } = req.body;
        const query = email ? { email } : { name: username };

        const user = await User.findOne(query).select('+password');
        if (!user) {
            return res.status(401).json({
                message: 'Invalid credentials'
            });
        }

        if (!user.isVerified) {
            return res.status(403).json({
                message: 'Please verify your account first'
            });
        }

        const isAuthenticated = await user.comparePassword(password);
        if (!isAuthenticated) {
            return res.status(401).json({
                message: 'Invalid credentials'
            });
        }

        const token = jwt.sign(
            {
                userId: user._id,
                email: user.email
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || '1d'
            }
        );

        return res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });
    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};
