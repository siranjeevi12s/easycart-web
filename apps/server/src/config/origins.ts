import { env } from './env';

const configuredOrigins = new Set(env.CORS_ORIGIN.map((origin) => origin.trim()).filter(Boolean));

export function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;
  if (configuredOrigins.has(origin)) return true;
  if (env.NODE_ENV === 'production') return false;
  return origin.startsWith('exp://') || origin.startsWith('http://10.') || origin.startsWith('http://192.168.');
}
