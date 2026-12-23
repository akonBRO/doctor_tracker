import mongoose from 'mongoose';
import type { Config } from './env.js';
import { Admin, Invitation, Challenge, Session } from '../models/auth.js';
import { DoctorModel } from '../models/doctor.js';
import { PatientModel } from '../models/patient.js';
import { RateLimit } from '../models/rate-limit.js';

export const databaseModels = [Admin, Invitation, Challenge, Session, DoctorModel, PatientModel];

export async function connectDatabase(
  config: Pick<Config, 'NODE_ENV' | 'MONGODB_URI'>,
  { prepareIndexes = false, sharedRateLimits = false } = {},
) {
  const models = sharedRateLimits ? [...databaseModels, RateLimit] : databaseModels;
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.MONGODB_URI, {
    maxPoolSize: sharedRateLimits ? 5 : 10,
    minPoolSize: sharedRateLimits ? 0 : 1,
    ...(sharedRateLimits ? { maxIdleTimeMS: 30_000 } : {}),
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
    waitQueueTimeoutMS: 5000,
    socketTimeoutMS: 15000,
    autoIndex: false,
    autoCreate: config.NODE_ENV !== 'production',
    ...(config.NODE_ENV === 'production' ? { tls: true } : {}),
  });
  const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') {
    await mongoose.disconnect();
    throw new Error('MongoDB must support transactions. Use Atlas or a local replica set.');
  }
  if (config.NODE_ENV !== 'production' || prepareIndexes) {
    // Only the explicit operator command opts into creation in production. Never sync/drop indexes.
    await Promise.all(models.map((model) => model.createIndexes()));
  } else {
    const differences = await Promise.all(models.map((model) => model.diffIndexes()));
    if (differences.some(({ toCreate }) => toCreate.length))
      throw new Error(
        'Required database indexes are missing or incompatible. Run the approved database preparation procedure.',
      );
  }
}
