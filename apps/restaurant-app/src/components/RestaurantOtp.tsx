import { useContext, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { AuthContext } from '../context/AppContext';
import { api, saveSession } from '../services/api';
import { AppButton } from './AppButton';
import { AppText } from './AppText';
import { AppTextField } from './AppTextField';

export type Challenge = {
  email: string;
  registration?: { name: string; password: string; phone?: string };
  retryAfterSec?: number;
};

export async function finishSignIn(data: any, setUser: (user: any) => void) {
  if (!data.token || !data.user || !['restaurant', 'admin'].includes(data.user.role)) {
    throw new Error('Please sign in with a restaurant account.');
  }
  await saveSession(data.token, data.refreshToken, data.user);
  setUser(data.user);
}

export function RestaurantOtp({ challenge, onEdit }: { challenge: Challenge; onEdit: () => void }) {
  const { email, registration } = challenge;
  const { setUser } = useContext(AuthContext);
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const [error, setError] = useState('');
  const [remaining, setRemaining] = useState(challenge.retryAfterSec ?? 60);
  const [until, setUntil] = useState(() => Date.now() + remaining * 1000);
  useEffect(() => {
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);

  const cooldown = (seconds: number) => {
    setRemaining(seconds);
    setUntil(Date.now() + seconds * 1000);
  };

  const submit = async (action: 'verify' | 'resend') => {
    if (busy || (action === 'verify' ? otp.length !== 6 : remaining > 0)) return;
    setBusy(action);
    setError('');
    try {
      if (action === 'resend') {
        await api.post('/auth/restaurant/otp-resend', {
          email, purpose: registration ? 'restaurant_register' : 'restaurant_login',
        });
        setOtp('');
        cooldown(60);
        Alert.alert('Code sent', 'Use the newest code in your inbox.');
        return;
      }
      const path = registration ? 'register-verify' : 'login-verify';
      const { data } = await api.post('/auth/restaurant/' + path, { ...registration, email, otp });
      await finishSignIn(data, setUser);
    } catch (e: any) {
      const detail = e.response?.data;
      if (detail?.retryAfterSec) cooldown(detail.retryAfterSec);
      setError(detail?.errors?.[0]?.msg || detail?.message || e.message || 'Please try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <AppText variant="title">Check your email</AppText>
      <AppText variant="body" tone="muted" style={{ marginBottom: 18 }}>
        Enter the latest six-digit code sent to {email}.
      </AppText>
      <AppTextField label="Verification code" value={otp} keyboardType="number-pad"
        onChangeText={value => { setOtp(value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
        disabled={!!busy} error={error} />
      <AppButton title={registration ? 'Verify and create account' : 'Verify and sign in'}
        loading={busy === 'verify'} disabled={!!busy || otp.length !== 6} onPress={() => submit('verify')} />
      <AppButton variant="text" title={remaining ? 'Resend in ' + remaining + 's' : 'Resend code'}
        loading={busy === 'resend'} disabled={!!busy || remaining > 0} onPress={() => submit('resend')} />
      <AppButton title="Edit details" variant="text" disabled={!!busy} onPress={onEdit} />
    </>
  );
}
