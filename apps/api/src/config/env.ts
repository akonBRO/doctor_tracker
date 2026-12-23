import { z } from 'zod';

const secret = z
  .string()
  .regex(/^[a-f0-9]{64}$/, 'Generate a 32-byte random hexadecimal secret.')
  .refine((value) => new Set(value).size >= 10, 'Secret is not sufficiently varied.');
const origin = z.url().refine((value) => {
  try {
    return /^https?:\/\//.test(value) && new URL(value).origin === value;
  } catch {
    return false;
  }
}, 'Use an origin without a path or trailing slash.');
const databaseUri = z.string().regex(/^mongodb(?:\+srv)?:\/\//);
const validateProductionDatabaseUri = (uri: string, report: (message: string) => void) => {
  if (!/^mongodb(?:\+srv)?:\/\/[^/?#]+\/[^/?#]+(?:\?|$)/.test(uri))
    report('Production requires an explicit database name.');
  const options = new URLSearchParams(uri.split('?')[1] ?? '');
  const values = new Map<string, string[]>();
  for (const [key, value] of options) {
    const normalized = key.toLowerCase();
    values.set(normalized, [...(values.get(normalized) ?? []), value.toLowerCase()]);
  }
  const disabled = (key: string) => values.get(key)?.some((value) => value !== 'true');
  const unsafe = ['tlsinsecure', 'tlsallowinvalidcertificates', 'tlsallowinvalidhostnames'].some(
    (key) => values.get(key)?.some((value) => value !== 'false'),
  );
  const tls =
    uri.startsWith('mongodb+srv://') ||
    values.get('tls')?.includes('true') ||
    values.get('ssl')?.includes('true');
  if (!tls || disabled('tls') || disabled('ssl') || unsafe)
    report('Production requires verified MongoDB TLS.');
};

export function loadVercelDatabaseConfig(input: NodeJS.ProcessEnv = process.env) {
  const uri = input.MONGODB_URI?.replace(
    /^(mongodb(?:\+srv)?:\/\/[^/?#]+)\/?(?=\?|$)/,
    '$1/doctor_tracker',
  );
  const result = databaseUri
    .superRefine((value, ctx) =>
      validateProductionDatabaseUri(value, (message) => ctx.addIssue({ code: 'custom', message })),
    )
    .safeParse(uri);
  if (!result.success || input.NODE_TLS_REJECT_UNAUTHORIZED === '0')
    throw new ConfigurationError(
      ['MONGODB_URI'],
      'Vercel requires a MongoDB URI with verified TLS.',
    );
  return { NODE_ENV: 'production', MONGODB_URI: result.data } as const;
}
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    HOST: z.enum(['127.0.0.1', '0.0.0.0', '::1', '::']).default('127.0.0.1'),
    WEB_ORIGIN: origin,
    MONGODB_URI: databaseUri,
    JWT_SECRET: secret,
    MFA_ENCRYPTION_KEY: secret,
    CSRF_SECRET: secret,
    ACCESS_TOKEN_MINUTES: z.coerce.number().int().min(1).max(15).default(5),
    REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    COOKIE_SECURE: z.enum(['true', 'false']).transform((value) => value === 'true'),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(3).default(0),
    API_INSTANCE_COUNT: z.coerce.number().int().min(1).max(1).optional(),
    WEB_CONCURRENCY: z.enum(['1']).optional(),
    NODE_APP_INSTANCE: z.never().optional(),
    NODE_TLS_REJECT_UNAUTHORIZED: z.enum(['1']).optional(),
  })
  .superRefine((env, ctx) => {
    if (new Set([env.JWT_SECRET, env.MFA_ENCRYPTION_KEY, env.CSRF_SECRET]).size !== 3)
      ctx.addIssue({
        code: 'custom',
        message: 'Use independent secrets for signing, encryption, and CSRF.',
      });
    if (
      env.NODE_ENV === 'production' &&
      (!env.COOKIE_SECURE || !env.WEB_ORIGIN.startsWith('https://'))
    )
      ctx.addIssue({ code: 'custom', message: 'Production requires HTTPS and secure cookies.' });
    if (env.NODE_ENV === 'production')
      validateProductionDatabaseUri(env.MONGODB_URI, (message) =>
        ctx.addIssue({ code: 'custom', path: ['MONGODB_URI'], message }),
      );
  });
export type Config = z.infer<typeof schema>;
export class ConfigurationError extends Error {
  constructor(
    public fields: string[],
    message: string,
  ) {
    super(message);
  }
}
export function loadConfig(
  input: NodeJS.ProcessEnv = process.env,
  runtime: 'node' | 'vercel' = 'node',
): Config {
  if (input.NODE_ENV === 'production') {
    const required =
      runtime === 'vercel' ? ['TRUST_PROXY_HOPS'] : ['TRUST_PROXY_HOPS', 'API_INSTANCE_COUNT'];
    const missing = required.filter((key) => input[key] === undefined);
    if (missing.length)
      throw new ConfigurationError(missing, `Production requires explicit ${missing.join(', ')}.`);
  }
  const result = schema.safeParse(input);
  if (!result.success)
    throw new ConfigurationError(
      [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? 'productionPolicy')))],
      `Invalid environment configuration: ${result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
    );
  return result.data;
}

export function loadVercelPublicOrigin(input: NodeJS.ProcessEnv = process.env) {
  const hostname =
    input.VERCEL_ENV === 'production' ? input.VERCEL_PROJECT_PRODUCTION_URL : input.VERCEL_URL;
  const result = origin.safeParse(
    input.APP_ORIGIN ?? (hostname ? `https://${hostname}` : undefined),
  );
  if (!result.success || !result.data.startsWith('https://'))
    throw new ConfigurationError(['APP_ORIGIN'], 'Vercel requires an HTTPS public origin.');
  return result.data;
}

export function loadVercelConfig(input: NodeJS.ProcessEnv = process.env) {
  return loadConfig(
    {
      ...input,
      ...loadVercelDatabaseConfig(input),
      WEB_ORIGIN: loadVercelPublicOrigin(input),
      COOKIE_SECURE: 'true',
      TRUST_PROXY_HOPS: '1',
    },
    'vercel',
  );
}
