/** Empty-list placeholder: icon + message + optional action. */
import { View } from 'react-native';
import { Icon, useTheme } from 'react-native-paper';
import { AppText } from './AppText';

interface Props {
  icon?: string;
  message: string;
  hint?: string;
}

export function EmptyState({ icon = 'tray', message, hint }: Props) {
  const theme = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 }}>
      <View style={{ padding: 15, borderRadius: 32, backgroundColor: theme.colors.primaryContainer }}>
        <Icon source={icon} size={30} color={theme.colors.onPrimaryContainer} />
      </View>
      <AppText variant="heading" style={{ marginTop: 12, textAlign: 'center' }}>
        {message}
      </AppText>
      {!!hint && (
        <AppText variant="body" tone="muted" style={{ marginTop: 4, textAlign: 'center' }}>
          {hint}
        </AppText>
      )}
    </View>
  );
}
