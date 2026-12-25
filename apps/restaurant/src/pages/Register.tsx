import { useState, useEffect } from 'react';
import { Alert, Box, Button, TextField, Typography, Link as MuiLink, FormControlLabel, Checkbox } from '@mui/material';
import { Link, useNavigate } from 'react-router-dom';
import { api, saveSession } from '../services/api';
import AuthCard from '../components/AuthCard';
import { useSnack } from '../components/useSnack';
import { brand } from '../theme/tokens';

const PRIVACY_POLICY_URL = '/privacy-policy';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [consent, setConsent] = useState(false);
  const nav = useNavigate();
  const { show, fail, host } = useSnack();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!consent) { show('Please agree to the Terms and Conditions and confirm you have read the Privacy Policy.', 'error'); return; }
    if (!form.name.trim() || !form.email.trim() || !form.password) { show('Name, email and password required', 'error'); return; }
    setBusy(true);
    try {
      const { data } = await api.post('/auth/restaurant/register-otp', { ...form, email: form.email.trim(), phone: form.phone.trim() || undefined });
      setStep(2);
      setCooldown(60);
      show(data.emailDelivered ? `Code sent to ${form.email}` : 'Email delivery disabled in development.', 'success');
      if (data._devOtp) setErr(`DEV ONLY — code: ${data._devOtp}`);
    } catch (e: any) {
      const msg = e.response?.data?.message || e.response?.data?.errors?.[0]?.msg || 'Failed';
      setErr(msg);
      fail(e, msg);
      if (e.response?.data?.retryAfterSec) setCooldown(e.response.data.retryAfterSec);
    } finally {
      setBusy(false);
    }
  };

  const verifyAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (otp.trim().length !== 6) { setErr('Enter the 6-digit code'); return; }
    setBusy(true);
    try {
      const { data } = await api.post('/auth/restaurant/register-verify', { ...form, email: form.email.trim(), phone: form.phone.trim() || undefined, otp: otp.trim() });
      saveSession(data.token, data.refreshToken, data.user);
      show('Account verified & created', 'success');
      nav('/');
    } catch (e: any) {
      const msg = e.response?.data?.message || e.response?.data?.errors?.[0]?.msg || 'Verification failed';
      setErr(msg);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    setBusy(true);
    try {
      const { data } = await api.post('/auth/restaurant/otp-resend', { email: form.email.trim(), purpose: 'restaurant_register' });
      setCooldown(60);
      show(data.emailDelivered ? 'New code sent' : 'Email delivery disabled in development.', 'success');
      if (data._devOtp) setErr(`DEV ONLY — code: ${data._devOtp}`);
    } catch (e: any) {
      setErr(e.response?.data?.message || 'Resend failed');
      if (e.response?.data?.retryAfterSec) setCooldown(e.response.data.retryAfterSec);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {step === 1 ? (
        <AuthCard title="Create Restaurant Account" sub="Enter details → verify email code → account created." onSubmit={requestOtp}>
          {err && <Alert severity="warning">{err}</Alert>}
          <TextField label="Owner Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required fullWidth autoComplete="name" />
          <TextField label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required fullWidth autoComplete="email" />
          <TextField label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} fullWidth autoComplete="tel" />
          <TextField label="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required fullWidth autoComplete="new-password" helperText="Min 6 chars — plus email OTP next" />
          <FormControlLabel
            control={<Checkbox checked={consent} onChange={(e) => setConsent(e.target.checked)} color="primary" />}
            label={
              <Typography variant="caption" sx={{ lineHeight: 1.5 }}>
                I agree to the <a href="/terms-and-conditions" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>Terms and Conditions</a> and have read the <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>Privacy Policy</a>.
              </Typography>
            }
            labelPlacement="end"
            sx={{ mb: 2 }}
          />
          <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ bgcolor: brand.primary, '&:hover': { bgcolor: brand.primaryDark }, minHeight: 48 }}>
            {busy ? 'Sending code…' : 'Send verification code →'}
          </Button>
          <Typography variant="body2" textAlign="center"><MuiLink color="inherit" underline="always" component={Link} to="/login">Already have account? Login</MuiLink></Typography>
        </AuthCard>
      ) : (
        <AuthCard title="Verify email" sub={`Code sent to ${form.email} — enter it to create your account.`} onSubmit={verifyAndCreate}>
          {err && <Alert severity={err.startsWith('DEV ONLY') ? 'info' : 'error'}>{err}</Alert>}
          <TextField label="6-digit code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            fullWidth required autoFocus inputMode="numeric" autoComplete="one-time-code"
            sx={{ '& input': { letterSpacing: 8, textAlign: 'center', fontSize: 22, fontWeight: 700 } }} placeholder="••••••" />
          <Button type="submit" variant="contained" size="large" disabled={busy || otp.length !== 6}
            sx={{ bgcolor: brand.primary, '&:hover': { bgcolor: brand.primaryDark }, minHeight: 48 }}>
            {busy ? 'Verifying…' : 'Verify & Create Account'}
          </Button>
          <Box display="flex" flexWrap="wrap" gap={1} justifyContent="space-between" alignItems="center">
            <Button onClick={() => { setStep(1); setOtp(''); setErr(''); }} disabled={busy}>← Edit details</Button>
            <Button onClick={resend} disabled={busy || cooldown > 0}>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}</Button>
          </Box>
        </AuthCard>
      )}
      {host}
    </>
  );
}
