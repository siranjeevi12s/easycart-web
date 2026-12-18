import { View, Image } from 'react-native';
import { Avatar, useTheme } from 'react-native-paper';
import { AppText } from '../../components/AppText';
import { AppButton } from '../../components/AppButton';
import { AppCard } from '../../components/AppCard';

interface Props {
  name?: string | null;
  email?: string | null;
  mode: string;
  toggle: () => void;
  onLogout: () => void;
}

export function ProfileHeader({ name, email, mode, toggle, onLogout }: Props) {
  const theme = useTheme();
  const initials = (name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <AppCard outlined padded>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <Avatar.Image
          size={64}
          source={{ uri: 'https://ui-avatars.com/api/?name=' + encodeURIComponent(name || 'User') + '&background=random' }}
          style={{ borderRadius: 32 }}
        />
        <View>
          <AppText variant="title" style={{ marginBottom: 2 }}>
            {name || 'Restaurant Owner'}
          </AppText>
          <AppText variant="caption" tone="muted">
            {email || 'No email'}
          </AppText>
        </View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AppText variant="body">Dark mode</AppText>
        </View>
        <AppButton title={mode === 'dark' ? 'Light' : 'Dark'} variant="outline" compact onPress={toggle} />
        <AppButton title="Logout" variant="text" compact onPress={onLogout} />
      </View>
    </AppCard>
  );
}
