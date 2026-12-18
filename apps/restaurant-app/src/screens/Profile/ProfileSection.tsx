import { View } from 'react-native';
import { AppText } from '../../components/AppText';
import { AppCard } from '../../components/AppCard';

interface Props {
  title?: string;
  subtitle?: string;
  padded?: boolean;
  outlined?: boolean;
  children: React.ReactNode;
  style?: any;
}

export function ProfileSection({ title, subtitle, padded = true, outlined = true, children, style }: Props) {
  return (
    <AppCard outlined={outlined} padded={padded} style={style}>
      {title && (
        <View style={{ marginBottom: 10 }}>
          <AppText variant="subheading" tone="primary" style={{ marginBottom: 4 }}>
            {title}
          </AppText>
          {subtitle && <AppText variant="caption" tone="muted">{subtitle}</AppText>}
        </View>
      )}
      {children}
    </AppCard>
  );
}
