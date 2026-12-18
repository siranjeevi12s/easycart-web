import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env';

import { sendGmail } from './gmail';

export interface SmtpStatus {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  from: string;
}

let transporter: Transporter | null = null;

export function smtpStatus(): SmtpStatus {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const secure = (process.env.SMTP_SECURE || (port === 465 ? 'true' : 'false')) === 'true';
  const from = (process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@easycart.local').trim();
  return { configured: Boolean(host && process.env.SMTP_USER && process.env.SMTP_PASS), host, port, secure, from };
}

function getTransporter(): Transporter | null {
  const s = smtpStatus();
  if (!s.configured) return null;
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: s.host,
    port: s.port,
    secure: s.secure,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

function otpHtml(otp: string, purpose: string, minutes: number): string {
  const title = purpose === 'restaurant_register' ? 'Verify your restaurant account' : 'Your restaurant login code';
  return `
  <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #eee;border-radius:12px">
    <h2 style="margin:0 0 8px">🍽️ EasyCart — ${title}</h2>
    <p style="color:#555">Use this one-time code to continue. It expires in <b>${minutes} minutes</b>.</p>
    <div style="font-size:32px;font-weight:800;letter-spacing:8px;text-align:center;background:#FFF8E1;border:1px dashed #F5C923;border-radius:8px;padding:16px;margin:16px 0">${otp}</div>
    <p style="color:#888;font-size:12px">Never share this code. If you didn't request it, ignore this email.</p>
  </div>`;
}

export async function sendOtpEmail(email: string, otp: string, purpose: string): Promise<{ delivered: boolean }> {
  const s = smtpStatus();
  const minutes = Number(process.env.OTP_EXPIRES_MINUTES || '10');
  const subject = purpose === 'restaurant_register' ? 'EasyCart — verify your restaurant account' : 'EasyCart — your login code';
  const gmail = env.EMAIL_PROVIDER === 'gmail_api';
  const message = {
    from: gmail ? { name: 'EasyCart', address: env.GMAIL_SENDER_EMAIL } : s.from,
    to: { name: '', address: email },
    subject,
    text: 'Your EasyCart code is ' + otp + '. It expires in ' + minutes + ' minutes.',
    html: otpHtml(otp, purpose, minutes),
  };
  if (gmail) {
    try {
      await sendGmail(message);
    } catch {
      throw Object.assign(new Error('OTP email delivery failed'), { status: 503 });
    }
  } else {
    const tx = getTransporter();
    if (!tx) {
      if (env.NODE_ENV === 'production') {
        throw Object.assign(new Error('OTP email delivery unavailable'), { status: 503 });
      }
      return { delivered: false };
    }
    await tx.sendMail(message);
  }
  return { delivered: true };
}

/** Verify SMTP credentials on demand (used by admin/debug, not on boot). */
export async function verifySmtp(): Promise<void> {
  const tx = getTransporter();
  if (!tx) throw new Error('SMTP not configured (SMTP_HOST/SMTP_USER/SMTP_PASS)');
  await tx.verify();
}
