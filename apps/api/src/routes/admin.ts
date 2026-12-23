import { Router } from 'express';
import { adminRecordIdSchema, adminStatusSchema, inviteAdminSchema } from '@doctor-tracker/shared';
import { requireAdmin } from '../middleware/authorization.js';
import type { CreateRateLimiter } from '../middleware/rate-limit.js';
import { rejectQueryParameters } from '../middleware/security.js';
import type { AuthService } from '../services/auth.js';
import {
  issueAdminInvitation,
  listAdminManagement,
  revokeAdminInvitation,
  setAdminDisabled,
} from '../services/admin.js';
import { AppError } from '../utils/errors.js';

export function adminRoutes(auth: AuthService, rateLimit: CreateRateLimiter, origin: string) {
  const router = Router();
  router.use(
    requireAdmin(auth),
    (_req, res, next) => {
      if (res.locals.admin.role !== 'super_admin')
        return next(
          new AppError(403, 'SUPER_ADMIN_REQUIRED', 'Super administrator access is required.'),
        );
      next();
    },
    rejectQueryParameters,
  );
  router.get('/', async (_req, res) => {
    res.json({ data: await listAdminManagement() });
  });
  router.post(
    '/invitations',
    rateLimit('admin-invites', {
      windowMs: 60 * 60_000,
      limit: 30,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      keyGenerator: (_req, res) => res.locals.admin.id,
      handler: (_req, _res, next) =>
        next(new AppError(429, 'RATE_LIMITED', 'Please wait before creating more invitations.')),
    }),
    async (req, res) => {
      const { email } = inviteAdminSchema.parse(req.body);
      res.status(201).json({ data: await issueAdminInvitation(email, origin) });
    },
  );
  router.delete('/invitations/:id', async (req, res) => {
    res.json({ data: await revokeAdminInvitation(adminRecordIdSchema.parse(req.params.id)) });
  });
  router.patch('/:id', async (req, res) => {
    const { disabled } = adminStatusSchema.parse(req.body);
    res.json({ data: await setAdminDisabled(adminRecordIdSchema.parse(req.params.id), disabled) });
  });
  return router;
}
