import nodemailer, { SendMailOptions } from 'nodemailer';
import { env } from '../config/env';

// Stream transport only builds MIME bytes. All network traffic uses HTTPS.
const mime = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'windows' });
let cached: { token: string; expires: number } | undefined;
let refreshing: Promise<string> | undefined;

async function post(url: string, headers: Record<string, string>, body: string) {
  const response = await fetch(url, {
    method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    // Do not log Google response bodies, request headers or message contents.
    console.error('[gmail]', url.includes('oauth2.') ? 'token' : 'send', response.status);
    throw Object.assign(new Error('Gmail request failed'), { status: response.status });
  }
  return response.json() as Promise<{ access_token?: string; expires_in?: number; id?: string }>;
}

async function refresh() {
  const form = new URLSearchParams({
    client_id: env.GMAIL_CLIENT_ID, client_secret: env.GMAIL_CLIENT_SECRET,
    refresh_token: env.GMAIL_REFRESH_TOKEN, grant_type: 'refresh_token',
  });
  const result = await post('https://oauth2.googleapis.com/token',
    { 'Content-Type': 'application/x-www-form-urlencoded' }, form.toString());
  if (!result.access_token) throw new Error('Missing Google token');
  cached = { token: result.access_token, expires: Date.now() + ((result.expires_in || 0) - 60) * 1000 };
  return cached.token;
}

function accessToken() {
  if (cached && cached.expires > Date.now()) return Promise.resolve(cached.token);
  return refreshing ??= refresh().finally(() => { refreshing = undefined; });
}

export async function sendGmail(message: SendMailOptions) {
  const { message: bytes } = await mime.sendMail(message);
  if (!Buffer.isBuffer(bytes)) throw new Error('Expected buffered MIME message');
  const body = JSON.stringify({ raw: bytes.toString('base64url') });
  const send = (token: string) => post('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body);
  const token = await accessToken();
  const result = await send(token).catch(async (error) => {
    // Only retry a definite authentication rejection, never an ambiguous timeout.
    if (error.status !== 401) throw error;
    if (cached?.token === token) cached = undefined;
    return send(await accessToken());
  });
  if (!result.id) throw new Error('Missing Gmail message ID');
}
