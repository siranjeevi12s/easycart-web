import { useState, useContext } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View, Pressable, Linking } from 'react-native';
import { Checkbox } from 'react-native-paper';
import { api, saveSession } from '../services/api';
import { AuthContext } from '../context/AppContext';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/AppButton';
import { AppTextField } from '../components/AppTextField';

const PRIVACY_POLICY_URL = 'https://simplecart.me/privacy-policy';
const TERMS_URL = 'https://simplecart.me/terms-and-conditions';

export default function Register({ navigation }: any) {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const { setUser } = useContext(AuthContext);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.password) return Alert.alert('Validation', 'Name, email and password required');
    if (!consent) return Alert.alert('Consent required', 'Please accept the Privacy Policy and Terms & Conditions to continue.');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/register', { ...form, role: 'customer' });
      await saveSession(data.token, data.refreshToken, data.user);
      setUser(data.user);
      await (globalThis as any).AsyncStorage?.setItem?.('easycart_privacy_consent', '1.0');
    } catch (e: any) {
      Alert.alert('Failed', e.response?.data?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center' }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 480, alignSelf: 'center', paddingVertical: 20 }}>
          <AppText variant="captionBold" tone="primary" style={{ letterSpacing: 1.4, marginBottom: 6 }}>EASYCART  /  CUSTOMER</AppText>
          <AppText variant="display">Create an account</AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 16 }}>
            Order before you arrive.
          </AppText>
          <AppTextField label="Full Name" value={form.name} onChangeText={set('name')} autoCapitalize="words" />
          <AppTextField label="Email" value={form.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" />
          <AppTextField label="Phone" value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
          <AppTextField label="Password" value={form.password} onChangeText={set('password')} secure secureToggle />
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
          <AppButton title="Register" onPress={submit} loading={busy} style={{ marginTop: 4 }} />
          <AppButton title="Already have an account? Login" variant="text" onPress={() => navigation.navigate('Login')} style={{ marginTop: 4 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
