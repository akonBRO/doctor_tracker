import mongoose from 'mongoose';
import type {
  AdminInvitation,
  AdminManagement,
  IssuedAdminInvitation,
} from '@doctor-tracker/shared';
import { Admin, Challenge, Invitation, Session } from '../models/auth.js';
import { AppError } from '../utils/errors.js';
import { hashToken, randomToken } from '../utils/security.js';
import { adminIdentity } from './auth.js';

function invitationSummary(invitation: {
  _id: { toString(): string };
  email: string;
  expiresAt: Date;
  consumedAt?: Date | null;
  revokedAt?: Date | null;
}): AdminInvitation {
  return {
    id: invitation._id.toString(),
    email: invitation.email,
    expiresAt: invitation.expiresAt.toISOString(),
    status: invitation.consumedAt ? 'accepted' : invitation.revokedAt ? 'revoked' : 'pending',
  };
}

export async function listAdminManagement(): Promise<AdminManagement> {
  const [admins, invitations] = await Promise.all([
    Admin.find()
      .select('name email role disabled mfaEnabled')
      .sort({ role: -1, name: 1, _id: 1 })
      .lean(),
    Invitation.find({ expiresAt: { $gt: new Date() } })
      .select('email expiresAt consumedAt revokedAt')
      .sort({ expiresAt: -1, _id: 1 })
      .lean(),
  ]);
  return {
    admins: admins.map((admin) => ({
      ...adminIdentity(admin),
      disabled: admin.disabled,
      mfaEnabled: admin.mfaEnabled,
    })),
    invitations: invitations.map(invitationSummary),
  };
}

export async function issueAdminInvitation(
  email: string,
  origin: string,
): Promise<IssuedAdminInvitation> {
  if (await Admin.exists({ email }))
    throw new AppError(409, 'ADMIN_EXISTS', 'This email already belongs to an administrator.');
  const token = randomToken();
  const invitation = await Invitation.create({
    email,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 24 * 3600_000),
  });
  return { invitation: invitationSummary(invitation), url: `${origin}/signup#invite=${token}` };
}

export async function revokeAdminInvitation(id: string) {
  const invitation = await Invitation.findOneAndUpdate(
    { _id: id, consumedAt: null, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!invitation)
    throw new AppError(404, 'INVITATION_NOT_PENDING', 'This invitation is no longer pending.');
  return invitationSummary(invitation);
}

export async function setAdminDisabled(id: string, disabled: boolean) {
  return mongoose.connection.transaction(async (session) => {
    const admin = await Admin.findById(id).session(session);
    if (!admin) throw new AppError(404, 'ADMIN_NOT_FOUND', 'This administrator was not found.');
    if (admin.role !== 'admin')
      throw new AppError(
        403,
        'SUPER_ADMIN_PROTECTED',
        'The super administrator account is protected.',
      );
    if (admin.disabled !== disabled) {
      admin.disabled = disabled;
      await admin.save({ session });
      await Challenge.deleteMany({ adminId: id }, { session });
      if (disabled)
        await Session.updateMany(
          { adminId: id, revokedAt: null },
          { revokedAt: new Date() },
          { session },
        );
    }
    return { ...adminIdentity(admin), disabled: admin.disabled, mfaEnabled: admin.mfaEnabled };
  });
}

export async function initializeLegacySuperAdmin() {
  return mongoose.connection.transaction(async (session) => {
    if (await Admin.exists({ role: 'super_admin' }).session(session)) return false;
    const admin = await Admin.findOneAndUpdate(
      { role: 'admin' },
      { $set: { role: 'super_admin' } },
      { session, sort: { createdAt: 1, _id: 1 } },
    );
    return !!admin;
  });
}
