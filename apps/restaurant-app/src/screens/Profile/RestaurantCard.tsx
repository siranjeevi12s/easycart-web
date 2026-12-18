import { View, Image, Switch } from 'react-native';
import { AppText } from '../../components/AppText';
import { AppCard } from '../../components/AppCard';
import { StatusChip } from '../../components/StatusChip';

interface Props {
  r: any;
  onToggleField: (r: any, field: 'isOpen' | 'isActive') => void;
}

export function RestaurantCard({ r, onToggleField }: Props) {
  const pending = r.approvalStatus === 'pending' || r.approvalStatus === 'under_review';
  const rejected = r.approvalStatus === 'rejected' || r.approvalStatus === 'suspended';

  return (
    <AppCard outlined key={r._id} padded style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyBold" style={{ flex: 1, marginBottom: 4 }}>
            {r.name}
          </AppText>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <StatusChip status={r.approvalStatus || 'pending'} />
            <StatusChip status={r.isActive ? 'Visible' : 'Hidden'} kind={r.isActive ? 'success' : 'muted'} />
          </View>
        </View>
      </View>

      {pending && (
        <AppText variant="caption" tone="info" style={{ marginBottom: 8 }}>
          {r.approvalStatus === 'pending'
            ? 'Submitted — waiting for admin approval.'
            : 'Under review by the admin team.'}
        </AppText>
      )}

      {rejected && (
        <AppText variant="caption" tone="error" style={{ marginBottom: 8 }}>
          {r.approvalStatus === 'rejected' ? 'Application rejected' : 'Suspended by admin'}
          {r.approvalNote ? `: ${r.approvalNote}` : ''} — not visible to customers.
        </AppText>
      )}

      <AppText variant="caption" tone="muted" style={{ marginBottom: 10 }}>
        {r.address} • {r.phone}
      </AppText>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <AppText variant="body">{r.isOpen ? 'Open for orders' : 'Closed'}</AppText>
        <Switch value={!!r.isOpen} onValueChange={() => onToggleField(r, 'isOpen')} />
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText variant="body">{r.isActive ? 'Visible to customers' : 'Hidden from customers'}</AppText>
        <Switch value={!!r.isActive} onValueChange={() => onToggleField(r, 'isActive')} />
      </View>
    </AppCard>
  );
}
