import express, { type Express } from 'express';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase } from './config/database.js';
import { ConfigurationError, loadVercelConfig } from './config/env.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { logger } from './utils/logger.js';

const handler = express();
handler.disable('x-powered-by');
let initialization: Promise<Express> | undefined;
let retryAfter = 0;

async function initialize() {
  const config = loadVercelConfig();
  mongoose.set('bufferCommands', false);
  await connectDatabase(config, { sharedRateLimits: true });
  return createApp(config, undefined, createRateLimiter(config.CSRF_SECRET));
}

handler.get('/api/v1/health/live', (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (Object.keys(req.query).length) {
    res.status(400).json({
      error: {
        code: 'INVALID_QUERY',
        message: 'Query parameters are not supported on this endpoint.',
      },
    });
    return;
  }
  res.json({ data: { status: 'ok' } });
});

handler.use(async (req, res) => {
  if (!initialization && Date.now() >= retryAfter) {
    initialization = initialize().catch(async (error: unknown) => {
      logger.error({
        event: 'vercel_api_initialization_failed',
        ...(error instanceof ConfigurationError ? { fields: error.fields } : {}),
      });
      await mongoose.disconnect().catch(() => undefined);
      retryAfter = Date.now() + 2_000;
      initialization = undefined;
      throw error;
    });
  }
  const app = await initialization?.catch(() => undefined);
  if (!app) {
    res
      .set('Cache-Control', 'no-store')
      .status(503)
      .json({
        error: { code: 'SERVICE_UNAVAILABLE', message: 'The service is temporarily unavailable.' },
      });
    return;
  }
  app(req, res);
});

export default handler;
