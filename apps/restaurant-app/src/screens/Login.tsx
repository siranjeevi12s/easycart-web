import { useContext, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View, Pressable, Linking } from 'react-native';
import { api } from '../services/api';
import { AuthContext } from '../context/AppContext';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/AppButton';
import { AppTextField } from '../components/AppTextField';
import { RestaurantOtp, finishSignIn, type Challenge } from '../components/RestaurantOtp';

const PRIVACY_POLICY_URL = 'https://restaurent.simplecart.me/privacy-policy';
const TERMS_URL = 'https://restaurent.simplecart.me/terms-and-conditions';

export default function Login({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [busy, setBusy] = useState(false);
  const { setUser } = useContext(AuthContext);

  const submit = async () => {
    if (!email.trim() || !password) return Alert.alert('Validation', 'Email and password required');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email: email.trim(), password });
      if (data.otpRequired) {
        setPassword('');
        setChallenge({ email: data.email });
        return;
      }
      await finishSignIn(data, setUser);
    } catch (e: any) {
      const detail = e.response?.data;
      if (detail?.otpRequired && detail.email) {
        setPassword('');
        setChallenge({ email: detail.email, retryAfterSec: detail.retryAfterSec });
        return;
      }
      Alert.alert('Login failed', detail?.errors?.[0]?.msg || detail?.message || e.message);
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
          <AppText variant="display">Restaurant sign in</AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 20 }}>
            Sign in with your password, then enter the code sent to your email.
          </AppText>
          <AppTextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <AppTextField label="Password" value={password} onChangeText={setPassword} secure secureToggle />
          <AppButton title="Sign in" onPress={submit} loading={busy} style={{ marginTop: 4 }} />
          <AppButton title="Create an account" variant="text" onPress={() => navigation.navigate('Register')} style={{ marginTop: 4 }} />
          <View style={{ marginTop: 12, flexDirection: 'row', justifyContent: 'center', gap: 12 }}>
            <Pressable accessibilityRole="link" hitSlop={6} onPress={() => Linking.openURL(PRIVACY_POLICY_URL)}>
              <AppText variant="caption" tone="primary" style={{ textDecorationLine: 'underline' }}>Privacy Policy</AppText>
            </Pressable>
            <Pressable accessibilityRole="link" hitSlop={6} onPress={() => Linking.openURL(TERMS_URL)}>
              <AppText variant="caption" tone="primary" style={{ textDecorationLine: 'underline' }}>Terms &amp; Conditions</AppText>
            </Pressable>
          </View>
          </>}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
