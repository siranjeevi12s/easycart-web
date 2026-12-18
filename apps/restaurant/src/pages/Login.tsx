import { useState, useEffect } from 'react';
import { Alert, Box, Button, TextField, Typography, Link as MuiLink } from '@mui/material';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { api, saveSession } from '../services/api';
import AuthCard from '../components/AuthCard';
import { brand } from '../theme/tokens';

const PRIVACY_POLICY_URL = 'https://easycart-demo-dev.netlify.app/privacy-policy';

export default function Login() {
  const [email, setEmail] = useState('restaurant@test.com');
  const [password, setPassword] = useState('password123');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const nav = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setInfo('');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      if (data.otpRequired) {
        setStep(2);
        setCooldown(60);
        setInfo(data.emailDelivered
          ? `Code sent to ${data.email} — check inbox/spam.`
          : 'SMTP not configured yet — code logged on server console (dev mode). Paste Zoho creds to deliver real emails.');
        if (data._devOtp) setInfo((p) => `${p} [dev code: ${data._devOtp}]`);
      } else if (data.token) {
        // Non-restaurant roles (shouldn't happen here) — legacy direct login
        saveSession(data.token, data.refreshToken, data.user);
        nav('/');
      }
    } catch (e: any) {
      const msg = e.response?.data?.message || e.response?.data?.errors?.[0]?.msg || 'Login failed';
      const retry = e.response?.data?.retryAfterSec;
      setErr(retry ? `${msg} (retry in ${retry}s)` : msg);
      if (e.response?.data?.otpRequired) { setStep(2); setCooldown(retry || 60); }
    } finally {
      setBusy(false);
    }
  };

  const submitOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim().length < 4) { setErr('Enter the 6-digit code'); return; }
    setErr(''); setBusy(true);
    try {
      const { data } = await api.post('/auth/restaurant/login-verify', { email, otp: otp.trim() });
      saveSession(data.token, data.refreshToken, data.user);
      if (data.user.role !== 'restaurant' && data.user.role !== 'admin') setErr('Only restaurant/admin can login here');
      else nav('/');
    } catch (e: any) {
      setErr(e.response?.data?.message || 'Invalid code');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    setErr(''); setBusy(true);
    try {
      const { data } = await api.post('/auth/restaurant/otp-resend', { email, purpose: 'restaurant_login' });
      setCooldown(60);
      setInfo(data.emailDelivered ? 'New code sent.' : 'SMTP not configured — code logged on server (dev mode).');
      if (data._devOtp) setInfo((p) => `${p} [dev code: ${data._devOtp}]`);
    } catch (e: any) {
      setErr(e.response?.data?.message || 'Resend failed');
      if (e.response?.data?.retryAfterSec) setCooldown(e.response.data.retryAfterSec);
    } finally {
      setBusy(false);
    }
  };

  if (step === 2) {
    return (
      <AuthCard title="Check your email" sub={`We sent a 6-digit code to ${email}`} onSubmit={submitOtp}>
        {err && <Alert severity="error">{err}</Alert>}
        {info && <Alert severity="info">{info}</Alert>}
        <TextField label="6-digit code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          fullWidth required autoFocus inputMode="numeric" autoComplete="one-time-code"
          sx={{ '& input': { letterSpacing: 8, textAlign: 'center', fontSize: 22, fontWeight: 700 } }} placeholder="••••••" />
        <Button type="submit" variant="contained" size="large" disabled={busy || otp.length < 4}
          sx={{ bgcolor: brand.primary, '&:hover': { bgcolor: brand.primaryDark }, minHeight: 48 }}>
          {busy ? 'Verifying…' : 'Verify & Login'}
        </Button>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Button onClick={() => { setStep(1); setOtp(''); setErr(''); }} disabled={busy}>← Back</Button>
          <Button onClick={resend} disabled={busy || cooldown > 0}>{cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}</Button>
        </Box>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Restaurant Login" sub="Password first, then a code to your email." onSubmit={submitPassword}>
      {err && <Alert severity="error">{err}</Alert>}
      {info && <Alert severity="info">{info}</Alert>}
      <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth required autoComplete="email" />
      <TextField label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} fullWidth required autoComplete="current-password" />
      <Button type="submit" variant="contained" size="large" disabled={busy} sx={{ bgcolor: brand.primary, '&:hover': { bgcolor: brand.primaryDark }, minHeight: 48 }}>
        {busy ? 'Checking…' : 'Continue → Send code'}
      </Button>
      <Typography variant="body2" textAlign="center">No account? <MuiLink component={RouterLink} to="/register">Register Restaurant</MuiLink></Typography>
      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center', gap: 2 }}>
        <Box sx={{ color: 'text.secondary', fontSize: '0.75rem', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>
          <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer">Privacy Policy</a>
        </Box>
        <Box sx={{ color: 'text.secondary', fontSize: '0.75rem', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } }}>
          <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer">Terms &amp; Conditions</a>
        </Box>
      </Box>
    </AuthCard>
  );
}
