import { View, Image, RefreshControl } from 'react-native';
import { AppTextField } from '../../components/AppTextField';
import { AppButton } from '../../components/AppButton';
import { AppText } from '../../components/AppText';

interface Props {
  form: any;
  setForm: (v: any) => void;
  creating: boolean;
  locBusy: boolean;
  image: string;
  onCreate: () => void;
  onUseMyLocation: () => void;
  onChoosePhoto: () => void;
}

export function ProfileForm({ form, setForm, creating, locBusy, image, onCreate, onUseMyLocation, onChoosePhoto }: Props) {
  return (
    <View style={{ marginBottom: 16 }}>
      <AppText variant="subheading" tone="primary" style={{ marginBottom: 10 }}>
        New restaurant
      </AppText>
      <AppText variant="caption" tone="muted" style={{ marginBottom: 14 }}>
        Fields marked <AppText tone="error">*</AppText> are required.
      </AppText>

      <AppTextField label="Restaurant Name *" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
      <AppTextField label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} multiline lines={2} />
      <AppTextField label="Address" value={form.address} onChangeText={(v) => setForm({ ...form, address: v })} multiline lines={2} />

      <AppButton title="Use my location" variant="outline" icon="crosshairs-gps" onPress={onUseMyLocation} loading={locBusy} style={{ marginBottom: 12 }} />

      <AppTextField label="Phone" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" />
      <AppTextField label="Image URL" value={image.startsWith('data:') ? '' : image} onChangeText={(v) => setForm({ ...form, image: v })} autoCapitalize="none" placeholder="https://… or choose below" />

      <AppButton title="Choose photo from gallery" variant="outline" icon="image" onPress={onChoosePhoto} style={{ marginBottom: 12 }} />

      {!!form.image && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <Image source={{ uri: form.image }} style={{ width: 88, height: 88, borderRadius: 14 }} />
          <AppButton title="Clear" variant="text" compact onPress={() => setForm({ ...form, image: '' })} />
        </View>
      )}

      <AppButton title="Create Profile" onPress={onCreate} loading={creating} />
    </View>
  );
}
