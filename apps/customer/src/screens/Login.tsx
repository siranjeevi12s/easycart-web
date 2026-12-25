import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View, Pressable, Linking } from 'react-native';
import { useTheme } from 'react-native-paper';
import { api, saveSession } from '../services/api';
import { AuthContext } from '../context/AppContext';
import { useContext } from 'react';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { AppButton } from '../components/AppButton';
import { AppTextField } from '../components/AppTextField';
import { AppCard } from '../components/AppCard';

const PRIVACY_POLICY_URL = 'https://simplecart.me/privacy-policy';
const TERMS_URL = 'https://simplecart.me/terms-and-conditions';

export default function Login({ navigation }: any) {
  const theme = useTheme();
  const [email, setEmail] = useState('customer@test.com');
  const [password, setPassword] = useState('password123');
  const [busy, setBusy] = useState(false);
  const { setUser } = useContext(AuthContext);

  const submit = async () => {
    if (!email.trim() || !password) return Alert.alert('Validation', 'Email and password required');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email: email.trim(), password });
      await saveSession(data.token, data.refreshToken, data.user);
      setUser(data.user);
    } catch (e: any) {
      Alert.alert('Login failed', e.response?.data?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center' }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 480, alignSelf: 'center', paddingVertical: 20 }}>
          <AppText variant="captionBold" tone="primary" style={{ letterSpacing: 1.4, marginBottom: 6 }}>EASYCART  /  CUSTOMER</AppText>
          <AppText variant="display">Welcome back</AppText>
          <AppText variant="body" tone="muted" style={{ marginBottom: 20 }}>
            Sign in to explore menus and save your favourites.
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
          <AppCard outlined style={{ marginTop: 12, backgroundColor: theme.colors.primaryContainer }}>
            <AppText variant="caption" tone="primary" style={{ textAlign: 'center' }}>
              Demo: customer@test.com / password123
            </AppText>
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
