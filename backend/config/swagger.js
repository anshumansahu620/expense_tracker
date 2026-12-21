import path from 'path';
import { fileURLToPath } from 'url';
import swaggerJsdoc from 'swagger-jsdoc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const port = process.env.PORT || 8081;

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Budget Management API',
            version: '1.0.0',
            description: 'API documentation for Budget and Expense Management'
        },
        servers: [
            {
                url: `http://localhost:${port}`,
                description: 'Development server'
            }
        ],
        tags: [
            {
                name: 'Auth',
                description: 'User registration, OTP verification, and authentication'
            },
            {
                name: 'Budget',
                description: 'Monthly budget management'
            },
            {
                name: 'Expense',
                description: 'Expense creation, editing, monthly listing, and budget comparison'
            }
        ],
        components: {
            securitySchemes: {
                BearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'
                }
            },
            schemas: {
                RegisterRequest: {
                    type: 'object',
                    required: ['email', 'password'],
                    properties: {
                        name: {
                            type: 'string',
                            maxLength: 50,
                            example: 'Anshuman Sahu'
                        },
                        username: {
                            type: 'string',
                            maxLength: 50,
                            description: 'Fallback display name if name is omitted',
                            example: 'anshuman'
                        },
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'user@example.com'
                        },
                        password: {
                            type: 'string',
                            format: 'password',
                            minLength: 8,
                            example: 'StrongPass123'
                        }
                    }
                },
                VerifyOtpRequest: {
                    type: 'object',
                    required: ['email', 'otp'],
                    properties: {
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'user@example.com'
                        },
                        otp: {
                            type: 'string',
                            example: '123456'
                        }
                    }
                },
                ResendOtpRequest: {
                    type: 'object',
                    required: ['email'],
                    properties: {
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'user@example.com'
                        }
                    }
                },
                LoginRequest: {
                    type: 'object',
                    required: ['password'],
                    properties: {
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'user@example.com'
                        },
                        username: {
                            type: 'string',
                            description: 'Used when email is omitted',
                            example: 'Anshuman Sahu'
                        },
                        password: {
                            type: 'string',
                            format: 'password',
                            example: 'StrongPass123'
                        }
                    }
                },
                UserSummary: {
                    type: 'object',
                    properties: {
                        id: {
                            type: 'string',
                            example: '67f1a2b3c4d5e6f7a8b9c0d1'
                        },
                        name: {
                            type: 'string',
                            example: 'Anshuman Sahu'
                        },
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'user@example.com'
                        }
                    }
                },
                LoginResponse: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                            example: 'Login successful'
                        },
                        token: {
                            type: 'string',
                            example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
                        },
                        user: {
                            $ref: '#/components/schemas/UserSummary'
                        }
                    }
                },
                BudgetInput: {
                    type: 'object',
                    required: ['budget', 'month', 'year'],
                    properties: {
                        budget: {
                            type: 'number',
                            minimum: 0.01,
                            example: 1500
                        },
                        month: {
                            type: 'integer',
                            minimum: 1,
                            maximum: 12,
                            example: 12
                        },
                        year: {
                            type: 'integer',
                            minimum: 1,
                            example: 2026
                        }
                    }
                },
                BudgetUpdateInput: {
                    type: 'object',
                    description: 'At least one field (budget, month, or year) is required',
                    properties: {
                        budget: {
                            type: 'number',
                            minimum: 0.01,
                            example: 2000
                        },
                        month: {
                            type: 'integer',
                            minimum: 1,
                            maximum: 12,
                            example: 12
                        },
                        year: {
                            type: 'integer',
                            minimum: 1,
                            example: 2026
                        }
                    }
                },
                Budget: {
                    type: 'object',
                    properties: {
                        _id: {
                            type: 'string',
                            example: '67f1a2b3c4d5e6f7a8b9c0d2'
                        },
                        budget: {
                            type: 'number',
                            example: 1500
                        },
                        user: {
                            type: 'string',
                            example: '67f1a2b3c4d5e6f7a8b9c0d1'
                        },
                        month: {
                            type: 'integer',
                            minimum: 1,
                            maximum: 12,
                            example: 12
                        },
                        year: {
                            type: 'integer',
                            minimum: 1,
                            example: 2026
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time'
                        },
                        updatedAt: {
                            type: 'string',
                            format: 'date-time'
                        }
                    }
                },
                BudgetResponse: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                            example: 'Budget added successfully'
                        },
                        budget: {
                            $ref: '#/components/schemas/Budget'
                        }
                    }
                },
                MonthlyBudgetResponse: {
                    type: 'object',
                    properties: {
                        count: {
                            type: 'integer',
                            example: 1
                        },
                        budgets: {
                            type: 'array',
                            items: {
                                $ref: '#/components/schemas/Budget'
                            }
                        }
                    }
                },
                ExpenseInput: {
                    type: 'object',
                    required: ['title', 'price'],
                    properties: {
                        title: {
                            type: 'string',
                            example: 'Groceries'
                        },
                        price: {
                            type: 'number',
                            minimum: 0.01,
                            example: 45.5
                        },
                        note: {
                            type: 'string',
                            example: 'Weekly supermarket run'
                        }
                    }
                },
                ExpenseUpdateInput: {
                    type: 'object',
                    description: 'At least one field (price, title, or note) is required',
                    properties: {
                        title: {
                            type: 'string',
                            example: 'Groceries'
                        },
                        price: {
                            type: 'number',
                            minimum: 0.01,
                            example: 60
                        },
                        note: {
                            type: 'string',
                            example: 'Updated receipt total'
                        }
                    }
                },
                Expense: {
                    type: 'object',
                    properties: {
                        _id: {
                            type: 'string',
                            example: '67f1a2b3c4d5e6f7a8b9c0d3'
                        },
                        title: {
                            type: 'string',
                            example: 'Groceries'
                        },
                        price: {
                            type: 'number',
                            example: 45.5
                        },
                        note: {
                            type: 'string',
                            example: 'Weekly supermarket run'
                        },
                        user: {
                            type: 'string',
                            example: '67f1a2b3c4d5e6f7a8b9c0d1'
                        },
                        createdAt: {
                            type: 'string',
                            format: 'date-time'
                        },
                        updatedAt: {
                            type: 'string',
                            format: 'date-time'
                        }
                    }
                },
                ExpenseResponse: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                            example: 'Expense added successfully'
                        },
                        expense: {
                            $ref: '#/components/schemas/Expense'
                        }
                    }
                },
                MonthlyExpensesResponse: {
                    type: 'object',
                    properties: {
                        month: {
                            type: 'integer',
                            example: 12
                        },
                        year: {
                            type: 'integer',
                            example: 2026
                        },
                        count: {
                            type: 'integer',
                            example: 2
                        },
                        totalAmount: {
                            type: 'number',
                            example: 150
                        },
                        expenses: {
                            type: 'array',
                            items: {
                                $ref: '#/components/schemas/Expense'
                            }
                        }
                    }
                },
                MonthlyComparisonResponse: {
                    type: 'object',
                    properties: {
                        month: {
                            type: 'integer',
                            example: 12
                        },
                        year: {
                            type: 'integer',
                            example: 2026
                        },
                        expenseCount: {
                            type: 'integer',
                            example: 2
                        },
                        totalExpenses: {
                            type: 'number',
                            example: 650
                        },
                        budgetCount: {
                            type: 'integer',
                            example: 1
                        },
                        totalBudget: {
                            type: 'number',
                            example: 1000
                        },
                        remainingBudget: {
                            type: 'number',
                            example: 350
                        },
                        overspentAmount: {
                            type: 'number',
                            example: 0
                        },
                        percentageUsed: {
                            type: 'number',
                            nullable: true,
                            example: 65
                        },
                        status: {
                            type: 'string',
                            enum: ['within_budget', 'on_limit', 'over_budget', 'no_budget'],
                            example: 'within_budget'
                        }
                    }
                },
                MessageResponse: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                            example: 'Operation completed successfully'
                        }
                    }
                },
                ErrorResponse: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                            example: 'Invalid or expired token'
                        },
                        error: {
                            type: 'string'
                        }
                    }
                }
            }
        },
        security: [
            {
                BearerAuth: []
            }
        ]
    },
    apis: [path.resolve(__dirname, '../routes/*.js').replace(/\\/g, '/')]
};

const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
