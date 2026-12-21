import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import swaggerUi from 'swagger-ui-express';

import authRoutes from './routes/authRoutes.js';
import budgetRoutes from './routes/budgetRouter.js';
import expenseRoutes from './routes/expenseRouter.js';
import notificationRoutes from './routes/notificationRouter.js';

import authMiddleware from './middleware/authMiddleware.js';
import swaggerSpec from './config/swagger.js';
import dbHeartbeat from './utils/dbHeartbeat.js';

const port = process.env.PORT || 8081;

const app = express();

const allowedOrigins = [
    process.env.FRONTEND_URL,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173'
].filter(Boolean);

// Middleware
app.use(cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Swagger API documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api-docs.json', (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
});

// Public routes
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/budget', authMiddleware, budgetRoutes);
app.use('/api/expense', authMiddleware, expenseRoutes);
app.use('/api/notifications', authMiddleware, notificationRoutes);

dbHeartbeat();

// Connect DB first, then start server
mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log('Connected to MongoDB');

        app.listen(port, () => {
            console.log(`Server started on port ${port}`);
        });
    })
    .catch((err) => {
        console.error('MongoDB connection failed:', err);
        process.exit(1);
    });
