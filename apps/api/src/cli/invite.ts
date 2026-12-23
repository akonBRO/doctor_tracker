import mongoose from 'mongoose';
import { emailSchema } from '@doctor-tracker/shared';
import { loadConfig, loadVercelDatabaseConfig, loadVercelPublicOrigin } from '../config/env.js';
import { connectDatabase } from '../config/database.js';
import { issueAdminInvitation } from '../services/admin.js';

async function main() {
  const vercel = process.argv[2] === '--vercel';
  const email = emailSchema.parse(process.argv[vercel ? 3 : 2]);
  const config = vercel ? loadVercelDatabaseConfig() : loadConfig();
  const origin = 'WEB_ORIGIN' in config ? config.WEB_ORIGIN : loadVercelPublicOrigin();
  await connectDatabase(config, { sharedRateLimits: vercel });
  const { url } = await issueAdminInvitation(email, origin);
  // This privileged CLI intentionally emits a one-time secret to its operator, never to application logs.
  // Fragment avoids sending invitations in request URLs, referrers, or web access logs.
  process.stdout.write(
    `Invitation for ${email} (expires in 24 hours):\n${url}\nShare privately. Never commit this link.\n`,
  );
}
main()
  .catch(() => {
    process.stderr.write(
      'Could not create invitation. Check the email, environment, and MongoDB replica set.\n',
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
