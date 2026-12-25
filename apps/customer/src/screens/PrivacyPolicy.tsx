import { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppButton } from '../components/AppButton';
import { ErrorBox } from '../components/ErrorBox';
import config from '../../app.json';

const uri = config.expo.extra.privacyPolicyUrl;

export default function PrivacyPolicy() {
  const theme = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [failed, setFailed] = useState(false);
  return (
    <View style={{ flex: 1, paddingBottom: bottom, backgroundColor: theme.colors.surface }}>
      {failed ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: 18 }}>
          <ErrorBox message="Couldn’t load the privacy policy" detail="Check your connection or open the page in your browser." onRetry={() => setFailed(false)} />
        </View>
      ) : (
        <WebView source={{ uri }} startInLoadingState
          renderLoading={() => <ActivityIndicator accessibilityLabel="Loading privacy policy" color={theme.colors.onSurface} style={{ position: 'absolute', alignSelf: 'center', top: '40%' }} />}
          onError={() => setFailed(true)} onHttpError={() => setFailed(true)} />
      )}
      <AppButton title="Open in browser" variant="text" icon="open-in-new"
        onPress={() => Linking.openURL(uri).catch(() => setFailed(true))} />
    </View>
  );
}
