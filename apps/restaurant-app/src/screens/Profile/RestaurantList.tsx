import { View } from 'react-native';
import { AppText } from '../../components/AppText';
import { EmptyState } from '../../components/EmptyState';
import { RestaurantCard } from './RestaurantCard';

interface Props {
  restaurants: any[];
  onToggleField: (r: any, field: 'isOpen' | 'isActive') => void;
}

export function RestaurantList({ restaurants, onToggleField }: Props) {
  if (restaurants.length === 0) {
    return (
      <View style={{ marginTop: 12 }}>
        <EmptyState icon="storefront-outline" message="No restaurant profiles yet" hint="Create your first restaurant above to start receiving orders." />
      </View>
    );
  }

  return (
    <View style={{ marginTop: 12 }}>
      {restaurants.map((r) => (
        <RestaurantCard key={r._id} r={r} onToggleField={onToggleField} />
      ))}
    </View>
  );
}
