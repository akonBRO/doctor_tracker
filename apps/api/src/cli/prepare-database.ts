import mongoose from 'mongoose';
import { loadConfig, loadVercelDatabaseConfig } from '../config/env.js';
import { connectDatabase } from '../config/database.js';
import { initializeLegacySuperAdmin } from '../services/admin.js';

// Privileged, explicit release operation. Not called by application startup or CI against Atlas.
async function main() {
  const args = process.argv.slice(2).join(' ');
  if (args !== '--apply-indexes' && args !== '--apply-indexes --vercel')
    throw new Error('Explicit index preparation approval is required.');
  const vercel = args.endsWith('--vercel');
  await connectDatabase(vercel ? loadVercelDatabaseConfig() : loadConfig(), {
    prepareIndexes: true,
    sharedRateLimits: vercel,
  });
  if (await initializeLegacySuperAdmin())
    process.stdout.write(
      'Assigned the super administrator role to the earliest registered account.\n',
    );
  process.stdout.write('Required indexes prepared; no indexes or records were deleted.\n');
}
main()
  .catch(() => {
    process.stderr.write(
      'Database preparation failed. Check configuration, access and index compatibility using the release runbook.\n',
    );
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
