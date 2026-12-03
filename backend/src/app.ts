import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { env } from './config/env';
import { sequelize } from './database/connection';
import { apiRateLimiter, loginRateLimiter } from './middleware/security.middleware';
import { errorHandler } from './middleware/error-handler';

import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import projectsRoutes from './modules/projects/projects.routes';
import expensesRoutes from './modules/expenses/expenses.routes';
import { portfolioEnquiriesRouter, projectEnquiriesRouter } from './modules/enquiries/enquiries.routes';
import vendorsRoutes from './modules/vendors/vendors.routes';
import materialsRoutes from './modules/materials/materials.routes';
import resourcesRoutes from './modules/resources/resources.routes';
import { globalAnalyticsRouter, projectAnalyticsRouter } from './modules/analytics/analytics.routes';
import systemRoutes from './modules/system/system.routes';

const app = express();
app.set('trust proxy', 1);

// Trust first reverse proxy (Nginx / Cloudflare / ALB) for accurate IP rate limiting & audit logs
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'same-site' }
  })
);

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:4200')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked origin: ${origin}`));
      }
    },
    credentials: true
  })
);

app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/api/v1', apiRateLimiter);

// Liveness & MySQL Readiness Probe
app.get('/api/v1/health', async (_req, res) => {
  try {
    await sequelize.authenticate();
    res.json({
      success: true,
      data: {
        status: 'healthy',
        service: 'ar-developers-tracker-api',
        database: 'connected',
        timestamp: new Date().toISOString()
      }
    });
  } catch {
    res.status(503).json({
      success: false,
      error: { code: 'DB_UNAVAILABLE', message: 'Database connection check failed' }
    });
  }
});

app.use('/api/v1/auth/login', loginRateLimiter);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', usersRoutes);
app.use('/api/v1/projects', projectsRoutes);
app.use('/api/v1/projects/:projectUuid/expenses', expensesRoutes);
app.use('/api/v1/enquiries', portfolioEnquiriesRouter);
app.use('/api/v1/projects/:projectUuid/enquiries', projectEnquiriesRouter);
app.use('/api/v1/vendors', vendorsRoutes);
app.use('/api/v1/projects/:projectUuid/materials', materialsRoutes);
app.use('/api/v1/projects/:projectUuid/resources', resourcesRoutes);
app.use('/api/v1/analytics', globalAnalyticsRouter);
app.use('/api/v1/projects/:projectUuid/analytics', projectAnalyticsRouter);
app.use('/api/v1/system', systemRoutes);

app.use(errorHandler);

export default app;