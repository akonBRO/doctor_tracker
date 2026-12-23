import { createHmac } from 'node:crypto';
import { rateLimit, type Options, type Store } from 'express-rate-limit';
import { RateLimit } from '../models/rate-limit.js';
import { AppError } from '../utils/errors.js';

function mongoStore(prefix: string, secret: string, windowMs: number): Store {
  const id = (key: string) => createHmac('sha256', secret).update(`${prefix}:${key}`).digest('hex');
  const expired = { $lte: [{ $ifNull: ['$expiresAt', new Date(0)] }, '$$NOW'] };
  return {
    prefix,
    async increment(key) {
      const _id = id(key);
      const update = (upsert: boolean) =>
        RateLimit.findOneAndUpdate(
          { _id },
          [
            {
              $set: {
                hits: { $cond: [expired, 1, { $add: ['$hits', 1] }] },
                expiresAt: { $cond: [expired, { $add: ['$$NOW', windowMs] }, '$expiresAt'] },
              },
            },
          ],
          { upsert, returnDocument: 'after', updatePipeline: true, setDefaultsOnInsert: false },
        ).lean();
      try {
        const counter = await update(true).catch((error: unknown) => {
          // Two function instances may both try to create the first counter for a key.
          if ((error as { code?: number }).code === 11000) return update(false);
          throw error;
        });
        if (!counter) throw new Error('The rate limit counter could not be updated.');
        return { totalHits: counter.hits, resetTime: counter.expiresAt };
      } catch {
        throw new AppError(503, 'RATE_LIMIT_UNAVAILABLE', 'Please try again shortly.');
      }
    },
    async decrement(key) {
      await RateLimit.updateOne({ _id: id(key), hits: { $gt: 0 } }, { $inc: { hits: -1 } });
    },
    async resetKey(key) {
      await RateLimit.deleteOne({ _id: id(key) });
    },
  };
}

export type CreateRateLimiter = ReturnType<typeof createRateLimiter>;

export function createRateLimiter(sharedSecret?: string) {
  return (name: string, options: Partial<Options> & Pick<Options, 'windowMs' | 'limit'>) =>
    rateLimit({
      ...(sharedSecret ? { store: mongoStore(name, sharedSecret, options.windowMs) } : {}),
      ...options,
    });
}
