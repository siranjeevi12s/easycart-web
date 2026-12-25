import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View, Pressable, Linking } from 'react-native';
import { Checkbox } from 'react-native-paper';
import { api } from '../services/api';
import { RestaurantOtp, type Challenge } from '../components/RestaurantOtp';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/AppButton';
import { AppTextField } from '../components/AppTextField';

const PRIVACY_POLICY_URL = 'https://restaurent.simplecart.me/privacy-policy';
const TERMS_URL = 'https://restaurent.simplecart.me/terms-and-conditions';

export default function Register({ navigation }: any) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [challenge, setChallenge] = useState<Challenge | null>(null);

  const submit = async () => {
    if (!name.trim() || !email.trim() || !password) return Alert.alert('Validation', 'Name, email and password required');
    if (!consent) return Alert.alert('Consent required', 'Please accept the Privacy Policy and Terms & Conditions to continue.');
    setBusy(true);
    const registration = { name: name.trim(), phone: phone.trim() || undefined, password };
    const address = email.trim().toLowerCase();
    try {
      await api.post('/auth/restaurant/register-otp', { ...registration, email: address });
      setChallenge({ email: address, registration });
    } catch (e: any) {
      const retry = e.response?.data?.retryAfterSec;
      if (e.response?.status === 429 && retry) {
        setChallenge({ email: address, registration, retryAfterSec: retry });
        return;
      }
      Alert.alert('Register failed', e.response?.data?.errors?.[0]?.msg || e.response?.data?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center' }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 480, alignSelf: 'center', paddingVertical: 20 }}>
          {challenge ? <RestaurantOtp challenge={challenge} onEdit={() => setChallenge(null)} /> : <>
          <AppText variant="captionBold" tone="primary" style={{ letterSpacing: 1.4, marginBottom: 6 }}>EASYCART  /  RESTAURANT</AppText>
          <AppText variant="display">Create your account</AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 20 }}>
            Verify your email to set up your restaurant profile.
          </AppText>
          <AppTextField label="Owner Name" value={name} onChangeText={setName} autoCapitalize="words" />
          <AppTextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <AppTextField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <AppTextField label="Password" value={password} onChangeText={setPassword} secure secureToggle />
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 12, marginBottom: 4 }}>
            <Checkbox
              status={consent ? 'checked' : 'unchecked'}
              onPress={() => setConsent((c) => !c)}
              color="#1D4ED8"
            />
            <Pressable onPress={() => setConsent((c) => !c)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <AppText variant="caption" style={{ marginLeft: 6, lineHeight: 20 }}>
                I agree to the <AppText variant="caption" tone="primary" style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}>Privacy Policy</AppText>{' '}
                and <AppText variant="caption" tone="primary" style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL(TERMS_URL)}>Terms &amp; Conditions</AppText>.
              </AppText>
            </Pressable>
          </View>
          <AppButton title="Send verification code" onPress={submit} loading={busy} style={{ marginTop: 4 }} />
          <AppButton title="Already registered? Sign in" variant="text" onPress={() => navigation.navigate('Login')} style={{ marginTop: 4 }} />
          </>}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
