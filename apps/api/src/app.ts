import { randomUUID } from 'node:crypto';
import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { ipKeyGenerator } from 'express-rate-limit';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { totpSchema, recoverySchema } from '@doctor-tracker/shared';
import type { Config } from './config/env.js';
import { AuthService } from './services/auth.js';
import { doctorRoutes } from './routes/doctors.js';
import { patientRoutes } from './routes/patients.js';
import { dashboardRoutes } from './routes/dashboard.js';
import { adminRoutes } from './routes/admin.js';
import { AppError } from './utils/errors.js';
import { hashPassword, hashToken, randomToken } from './utils/security.js';
import {
  cookieNames,
  cookieOptions,
  csrfProtection,
  csrfToken,
  validCsrf,
  rejectUnsafeInput,
  rejectQueryParameters,
} from './middleware/security.js';
import { Challenge } from './models/auth.js';
import { logger } from './utils/logger.js';
import type { RuntimeState } from './runtime.js';
import { createRateLimiter } from './middleware/rate-limit.js';

export async function createApp(
  config: Config,
  state: RuntimeState = { draining: false },
  rateLimit = createRateLimiter(),
) {
  const app = express();
  const auth = new AuthService(config, await hashPassword(randomToken()));
  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.use((req, res, next) => {
    res.locals.requestId = randomUUID();
    res.setHeader('X-Request-Id', res.locals.requestId);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const start = Date.now();
    res.on('finish', () =>
      logger.info({
        event: 'http',
        requestId: res.locals.requestId,
        method: req.method,
        status: res.statusCode,
        durationMs: Date.now() - start,
      }),
    );
    next();
  });
  app.use(helmet({ hsts: config.COOKIE_SECURE ? undefined : false }));
  const limiter = (name: string, limit: number, windowMs = 15 * 60_000) =>
    rateLimit(name, {
      windowMs,
      limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler(_req, _res, next) {
        next(
          new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please wait before trying again.'),
        );
      },
    });
  app.use('/api/v1', limiter('api', 200, 60_000));
  app.use(
    cors({
      origin(origin, callback) {
        callback(
          origin && origin !== config.WEB_ORIGIN
            ? new AppError(403, 'CORS_REJECTED', 'This origin is not allowed.')
            : null,
          true,
        );
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    }),
  );
  const ordinaryJson = express.json({ limit: '16kb', strict: true });
  const patientJson = express.json({ limit: '64kb', strict: true });
  // Expanded multilingual registration notes need a bounded larger body; auth and doctor limits stay unchanged.
  app.use((req, res, next) => {
    const patientWrite =
      (req.method === 'POST' &&
        /^\/api\/v1\/doctors\/[a-fA-F0-9]{24}\/patients\/?$/.test(req.path)) ||
      (req.method === 'PATCH' && /^\/api\/v1\/patients\/[a-fA-F0-9]{24}\/?$/.test(req.path));
    (patientWrite ? patientJson : ordinaryJson)(req, res, next);
  }, cookieParser());
  app.use(csrfProtection(config), rejectUnsafeInput);
  app.get('/api/v1/health/live', rejectQueryParameters, (_req, res) =>
    res.json({ data: { status: 'ok' } }),
  );
  app.get(['/api/v1/health', '/api/v1/health/ready'], rejectQueryParameters, (_req, res) =>
    res.status(mongoose.connection.readyState === 1 && !state.draining ? 200 : 503).json({
      data: {
        status: mongoose.connection.readyState === 1 && !state.draining ? 'ok' : 'unavailable',
      },
    }),
  );
  app.use('/api/v1', (req, _res, next) => {
    if (state.draining)
      return next(
        new AppError(503, 'SERVICE_DRAINING', 'The service is restarting. Please try again.'),
      );
    // CSRF issuance is stateless; readiness above remains available during outages.
    if (req.method === 'GET' && req.path === '/auth/csrf') return next();
    if (mongoose.connection.readyState !== 1)
      return next(
        new AppError(
          503,
          'DATABASE_UNAVAILABLE',
          'The database is temporarily unavailable. Please try again.',
        ),
      );
    next();
  });
  const router = express.Router();
  router.use(rejectQueryParameters);
  router.get('/csrf', (req, res) => {
    const current: unknown = req.cookies[cookieNames(config).csrf];
    const token = validCsrf(current, config) ? current : csrfToken(config);
    res.cookie(cookieNames(config).csrf, token, { ...cookieOptions(config), maxAge: 86400_000 });
    res.json({ data: { token } });
  });
  const credentialsLimiter = limiter('login-ip', 10);
  const accountLimiter = rateLimit('login-account', {
    windowMs: 15 * 60_000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) =>
      typeof req.body?.email === 'string'
        ? hashToken(req.body.email.toLowerCase().trim())
        : ipKeyGenerator(req.ip ?? 'unknown'),
    handler(_req, _res, next) {
      next(
        new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please wait before trying again.'),
      );
    },
  });
  router.post('/signup', limiter('signup', 5), async (req, res) => {
    res.status(201).json({ data: await auth.signup(req, res) });
  });
  router.post('/login', credentialsLimiter, accountLimiter, async (req, res) => {
    res.json({ data: await auth.login(req, res) });
  });
  router.use(
    '/mfa',
    limiter('mfa-ip', 20),
    rateLimit('mfa-account', {
      windowMs: 15 * 60_000,
      limit: 15,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: async (req) => {
        const value: unknown = req.cookies[cookieNames(config).challenge];
        const challenge =
          typeof value === 'string'
            ? await Challenge.findOne({ tokenHash: hashToken(value) })
            : null;
        return challenge ? challenge.adminId.toString() : ipKeyGenerator(req.ip ?? 'unknown');
      },
      handler(_req, _res, next) {
        next(
          new AppError(
            429,
            'RATE_LIMITED',
            'Too many verification attempts. Please wait before trying again.',
          ),
        );
      },
    }),
  );
  router.get('/mfa/challenge', async (req, res) => {
    res.json({ data: await auth.challengeStatus(req) });
  });
  router.post('/mfa/setup', async (req, res) => {
    res.json({ data: await auth.setup(req) });
  });
  router.post('/mfa/verify', async (req, res) => {
    res.json({ data: await auth.completeMfa(req, res, totpSchema.parse(req.body).code) });
  });
  router.post('/mfa/recovery', async (req, res) => {
    res.json({ data: await auth.completeMfa(req, res, recoverySchema.parse(req.body).code, true) });
  });
  router.post('/refresh', limiter('refresh', 30), async (req, res) => {
    res.json({ data: await auth.refresh(req, res) });
  });
  router.post('/logout', limiter('logout', 30), async (req, res) => {
    res.json({ data: await auth.logout(req, res) });
  });
  router.get('/me', async (req, res) => {
    res.json({ data: { admin: await auth.authenticate(req) } });
  });
  app.use('/api/v1/auth', router);
  app.use('/api/v1/admin', adminRoutes(auth, rateLimit, config.WEB_ORIGIN));
  app.use('/api/v1/dashboard', dashboardRoutes(auth, rateLimit));
  app.use('/api/v1', patientRoutes(auth, rateLimit));
  app.use('/api/v1/doctors', doctorRoutes(auth, rateLimit));
  app.use((_req, _res, next) =>
    next(new AppError(404, 'NOT_FOUND', 'This endpoint does not exist.')),
  );
  const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
    const requestId = res.locals.requestId as string;
    if (error instanceof ZodError) {
      res.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Check the form fields and try again.',
          fields: error.flatten().fieldErrors,
          requestId,
        },
      });
      return;
    }
    if (error instanceof AppError) {
      const actions: Record<string, string> = {
        '/api/v1/auth/login': 'login',
        '/api/v1/auth/signup': 'invitation_signup',
        '/api/v1/auth/mfa/verify': 'mfa_verification',
        '/api/v1/auth/mfa/recovery': 'mfa_recovery',
        '/api/v1/auth/refresh': 'session_refresh',
        '/api/v1/auth/logout': 'logout',
      };
      const action = actions[req.path];
      if (action && error.status >= 400 && error.status < 500)
        logger.warn({
          event: 'authentication_rejected',
          action,
          code: error.code,
          status: error.status,
          requestId,
        });
      res
        .status(error.status)
        .json({ error: { code: error.code, message: error.message, requestId } });
      return;
    }
    if (error?.type === 'entity.too.large') {
      res.status(413).json({
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'This request is too large.', requestId },
      });
      return;
    }
    if (error instanceof SyntaxError && 'body' in error) {
      res
        .status(400)
        .json({ error: { code: 'INVALID_JSON', message: 'Send a valid JSON object.', requestId } });
      return;
    }
    if (error?.code === 11000) {
      res.status(400).json({
        error: {
          code: 'REGISTRATION_FAILED',
          message: 'Registration could not be completed. Contact your administrator.',
          requestId,
        },
      });
      return;
    }
    if (error?.code === 50) {
      res.status(503).json({
        error: {
          code: 'QUERY_TIMEOUT',
          message:
            'The directory is taking longer than expected. Refine your search and try again.',
          requestId,
        },
      });
      return;
    }
    logger.error({ event: 'request_failed', requestId });
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong. Please try again later.',
        requestId,
      },
    });
  };
  app.use(errorHandler);
  return app;
}
