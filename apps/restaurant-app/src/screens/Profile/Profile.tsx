import { useCallback, useContext, useEffect, useState } from 'react';
import { Alert, RefreshControl, View, TouchableOpacity } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { api, clearSession } from '../../services/api';
import { getCurrentAddress } from '../../utils/location';
import { pickGalleryImage } from '../../utils/image';
import { AuthContext } from '../../context/AppContext';
import { useAppThemeMode } from '../../theme/ThemeContext';
import { Screen } from '../../components/Screen';
import { AppText } from '../../components/AppText';
import { AppButton } from '../../components/AppButton';
import { EmptyState } from '../../components/EmptyState';
import { ProfileHeader } from './ProfileHeader';
import { ProfileForm } from './ProfileForm';
import { RestaurantList } from './RestaurantList';
import { ProfileSection } from './ProfileSection';

const EMPTY_FORM = { name: '', description: '', address: '', phone: '', image: '' };
const PRIVACY_POLICY_URL = 'https://easycart-demo-dev.netlify.app/privacy-policy';

export default function Profile({ navigation }: any) {
  const { user, setUser } = useContext(AuthContext);
  const { mode, toggle } = useAppThemeMode();
  const [restaurants, setRestaurants] = useState<any[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [locBusy, setLocBusy] = useState(false);

  const load = useCallback(async (quiet = false) => {
    try {
      const { data } = await api.get('/restaurants/my');
      setRestaurants(data || []);
    } catch (e: any) {
      if (!quiet) console.error('Failed to load restaurants', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { load(true).catch(() => {}); }, 20000);
    return () => clearInterval(t);
  }, [load]);

  const create = async () => {
    if (!form.name.trim()) return Alert.alert('Validation', 'Restaurant name required');
    setCreating(true);
    try {
      await api.post('/restaurants', form);
      setForm(EMPTY_FORM);
      load();
    } catch (e: any) {
      Alert.alert('Failed', e.response?.data?.message || 'Error');
    } finally {
      setCreating(false);
    }
  };

  const toggleField = async (r: any, field: 'isOpen' | 'isActive') => {
    try {
      await api.put(`/restaurants/${r._id}`, { [field]: !r[field] });
      load(true);
    } catch (e: any) {
      Alert.alert('Update failed', e.response?.data?.message || 'Error');
    }
  };

  const logout = async () => {
    await clearSession();
    setUser(null);
  };

  const useMyLocation = async () => {
    setLocBusy(true);
    try {
      const loc = await getCurrentAddress();
      setForm((f) => ({ ...f, address: loc.address }));
    } catch (e: any) {
      Alert.alert('Location failed', e.message || 'Could not determine location');
    } finally {
      setLocBusy(false);
    }
  };

  const choosePhoto = async () => {
    const uri = await pickGalleryImage();
    if (uri) {
      setForm((f) => ({ ...f, image: uri }));
    }
  };

  if (loading) {
    return (
      <Screen scroll={false} style={{ justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </Screen>
    );
  }

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
      <AppText variant="title" style={{ marginBottom: 16 }}>
        Profile
      </AppText>

      <ProfileSection>
        <ProfileHeader
          name={user?.name}
          email={user?.email}
          mode={mode}
          toggle={toggle}
          onLogout={logout}
        />
      </ProfileSection>

      <AppButton
        title="Privacy Policy"
        variant="text"
        onPress={() => navigation?.navigate('PrivacyPolicy')}
        style={{ marginHorizontal: 16, marginBottom: 12, alignSelf: 'flex-start' }}
      />

      <ProfileSection title="Create your restaurant" subtitle="Set up your restaurant profile to start receiving orders.">
        <ProfileForm
          form={form}
          setForm={setForm}
          creating={creating}
          locBusy={locBusy}
          image={form.image}
          onCreate={create}
          onUseMyLocation={useMyLocation}
          onChoosePhoto={choosePhoto}
        />
      </ProfileSection>

      <ProfileSection title="Your restaurants" subtitle="Manage your active restaurant profiles.">
        <RestaurantList restaurants={restaurants} onToggleField={toggleField} />
      </ProfileSection>
    </Screen>
  );
}
