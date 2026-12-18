import React, { useState, useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { AppCard } from '../components/AppCard';

const PRIVACY_POLICY_URL = 'https://easycart-demo-dev.netlify.app/privacy-policy';

export default function PrivacyPolicy({ navigation }: any) {
  const [loading, setLoading] = useState(true);

  return (
    <Screen padded={false} topPad={0}>
      <AppCard padded={false} style={styles.card}>
        <AppText variant="subheading" style={styles.header}>Privacy Policy</AppText>
        <AppText variant="caption" tone="muted" style={styles.sub}>
          Last updated: December 7, 2026 &nbsp;•&nbsp; Version 1.0
        </AppText>
        <View style={styles.webviewContainer}>
          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color="#1D4ED8" />
            </View>
          ) : (
            <WebView
              source={{ uri: PRIVACY_POLICY_URL }}
              originWhitelist={['*']}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              onLoadStart={() => setLoading(true)}
              onLoadEnd={() => setLoading(false)}
              onError={() => setLoading(false)}
              style={styles.webview}
            />
          )}
        </View>
      </AppCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 0, borderRadius: 0, shadowOpacity: 0, elevation: 0, borderWidth: 0 },
  header: { fontSize: 20, marginBottom: 4 },
  sub: { marginBottom: 12 },
  webviewContainer: { flex: 1, borderTopWidth: 1, borderColor: '#E5E7EB' },
  webview: { flex: 1 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
});
