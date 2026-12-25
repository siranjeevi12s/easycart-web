import { useCallback, useContext, useEffect, useState } from 'react';
import { View, FlatList, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button as PaperButton, IconButton, Modal, Portal, useTheme } from 'react-native-paper';
import { api } from '../services/api';
import { CartContext } from '../context/AppContext';
import { useSnackbar } from '../components/Snackbar';
import { AppText } from '../components/AppText';
import { AppCard } from '../components/AppCard';
import { FoodImage } from '../components/FoodImage';
import { QtyStepper } from '../components/QtyStepper';
import { EmptyState } from '../components/EmptyState';
import { ListSkeleton } from '../components/Skeleton';
import { ErrorBox } from '../components/ErrorBox';
import { StatusChip } from '../components/StatusChip';
import { getFavDishes, getFavRestaurants, toggleFavDish, toggleFavRestaurant, type FavDish } from '../utils/favorites';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function Restaurant({ route, navigation }: any) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const snack = useSnackbar();
  const { restaurant } = route.params;
  const [menu, setMenu] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const { cart, addToCart } = useContext(CartContext);
  const [favRest, setFavRest] = useState(false);
  const [favDishIds, setFavDishIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [selQty, setSelQty] = useState(1);

  const loadMenu = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const { data } = await api.get(`/restaurants/${restaurant._id}/menu`);
      if (!Array.isArray(data)) throw new Error();
      setMenu(data.filter(d => d?._id && d.name && d.price != null && Number.isFinite(Number(d.price))));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [restaurant._id]);

  useEffect(() => {
    loadMenu();
    getFavRestaurants().then((f) => setFavRest(f.includes(restaurant._id)));
    getFavDishes().then((f) => setFavDishIds(f.map((d) => d.id)));
  }, [restaurant._id, loadMenu]);

  const count = cart.items.reduce((sum: number, item: any) => sum + item.quantity, 0);
  const quickAdd = (item: any, qty = 1) => {
    if (!restaurant.isOpen) return snack.show('Restaurant is closed right now');
    for (let i = 0; i < qty; i++) addToCart(restaurant._id, item, restaurant.name);
  };

  const openDish = (item: any) => {
    setSelected(item);
    setSelQty(1);
  };

  const toggleRest = async () => {
    const { added } = await toggleFavRestaurant(restaurant._id);
    setFavRest(added);
    snack.show(added ? 'Saved to favorites' : 'Removed from favorites');
  };

  const toggleDish = async (item: any) => {
    const dish: FavDish = { id: item._id, name: item.name, price: item.price, restaurantId: restaurant._id, restaurantName: restaurant.name, image: item.image };
    const { favs, added } = await toggleFavDish(dish);
    setFavDishIds(favs.map((d) => d.id));
    snack.show(added ? `Saved ${item.name}` : `Removed ${item.name}`);
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: 0, padding: 16 }}>
        <ListSkeleton rows={5} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: 0, padding: 16 }}>
        <ErrorBox message="Unable to load menu" detail="Please check your connection and try again." onRetry={loadMenu} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background, paddingTop: 0 }}>
      {/* Cover image */}
      {restaurant.image && (
        <FoodImage
          uri={restaurant.image}
          width={SCREEN_WIDTH}
          height={200}
          rounded={false}
          style={{ width: '100%', height: 200 }}
          accessibilityLabel={`Cover photo of ${restaurant.name}`}
        />
      )}

      <View style={{ padding: 16, paddingBottom: 8 }}>
        {/* Restaurant details */}
        <AppCard padded style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="title" style={{ marginBottom: 6 }}>
                {restaurant.name}
              </AppText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                {restaurant.rating != null && (
                  <AppText variant="bodyBold" style={{ marginRight: 6 }}>
                    {restaurant.rating} ★
                  </AppText>
                )}
                <StatusChip status={restaurant.isOpen ? 'Open' : 'Closed'} kind={restaurant.isOpen ? 'success' : 'error'} />
              </View>
              {restaurant.address && (
                <AppText variant="body" tone="muted" style={{ marginBottom: 2 }}>
                  {restaurant.address}
                </AppText>
              )}
              {restaurant.phone && (
                <AppText variant="body" tone="muted" style={{ marginBottom: 8 }}>
                  {restaurant.phone}
                </AppText>
              )}
              {restaurant.description && (
                <AppText variant="body" tone="text" style={{ lineHeight: 20, marginBottom: 4 }}>
                  {restaurant.description}
                </AppText>
              )}
            </View>
            <IconButton
              icon={favRest ? 'heart' : 'heart-outline'}
              iconColor={favRest ? theme.colors.error : theme.colors.onSurfaceVariant}
              onPress={toggleRest}
              accessibilityLabel={favRest ? 'Remove restaurant from favorites' : 'Save restaurant to favorites'}
            />
          </View>
        </AppCard>

        {/* Menu */}
        <AppText variant="subheading" style={{ marginBottom: 8 }}>
          Menu
        </AppText>

        <FlatList
          data={menu}
          keyExtractor={(i) => i._id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<EmptyState icon="food" message="No menu items yet." />}
          renderItem={({ item }) => {
            const disabled = !item.isAvailable || !restaurant.isOpen;
            const faved = favDishIds.includes(item._id);
            return (
              <AppCard padded={false} onPress={() => openDish(item)} accessibilityLabel={`${item.name}, ₹${item.price}`}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 }}>
                  <View style={{ marginRight: 2 }}>
                    <FoodImage uri={item.image} width={80} height={80} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <AppText variant="bodyBold" numberOfLines={1} style={{ marginBottom: 2 }}>
                      {item.name}
                    </AppText>
                    {item.description && (
                      <AppText variant="caption" tone="muted" numberOfLines={2} style={{ marginBottom: 4 }}>
                        {item.description}
                      </AppText>
                    )}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <AppText variant="bodyBold">₹{item.price}</AppText>
                      <AppText variant="caption" tone="muted">{item.category}</AppText>
                    </View>
                    {!item.isAvailable && (
                      <AppText variant="caption" tone="error" style={{ marginTop: 2 }}>
                        Unavailable
                      </AppText>
                    )}
                  </View>
                  <View style={{ gap: 8 }}>
                    <IconButton
                      icon={faved ? 'heart' : 'heart-outline'}
                      size={20}
                      iconColor={faved ? theme.colors.error : theme.colors.onSurfaceVariant}
                      onPress={() => toggleDish(item)}
                      style={{ margin: 0 }}
                      accessibilityLabel={faved ? `Unsave ${item.name}` : `Save ${item.name}`}
                    />
                    <PaperButton
                      mode="contained"
                      disabled={disabled}
                      onPress={() => quickAdd(item)}
                      style={{ borderRadius: 12, minWidth: 70 }}
                      accessibilityLabel={`Add ${item.name} to cart`}
                    >
                      ADD
                    </PaperButton>
                  </View>
                </View>
              </AppCard>
            );
          }}
        />
      </View>

      {cart.items.length > 0 && (
        <PaperButton
          mode="contained"
          onPress={() => navigation.navigate('Main', { screen: 'Cart' })}
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            borderRadius: 0,
            paddingBottom: insets.bottom + 4,
            backgroundColor: theme.colors.primary,
          }}
          contentStyle={{ minHeight: 56 }}
          textColor={theme.colors.onPrimary}
          accessibilityLiveRegion="polite"
        >
          {count} {count === 1 ? "item" : "items"} • View cart
        </PaperButton>
      )}

      {/* Food detail modal */}
      <Portal>
        <Modal visible={!!selected} onDismiss={() => setSelected(null)} contentContainerStyle={{ backgroundColor: theme.colors.surface, margin: 20, borderRadius: 16, overflow: 'hidden' }}>
          {selected && (
            <View>
              {!!selected.image && (
                <FoodImage uri={selected.image} width={SCREEN_WIDTH} height={220} rounded={false} style={{ width: '100%' }} />
              )}
              <IconButton icon="close" onPress={() => setSelected(null)} style={{ position: 'absolute', top: 12, right: 12, zIndex: 10 }} accessibilityLabel="Close" />
              <View style={{ padding: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <AppText variant="heading" style={{ flex: 1 }}>
                    {selected.name}
                  </AppText>
                  <IconButton
                    icon={favDishIds.includes(selected._id) ? 'heart' : 'heart-outline'}
                    iconColor={theme.colors.error}
                    onPress={() => toggleDish(selected)}
                    accessibilityLabel="Toggle favorite"
                  />
                </View>
                <AppText variant="caption" tone="muted" style={{ marginTop: 2 }}>
                  {selected.category} • {restaurant.name}
                </AppText>
                {!!selected.description && (
                  <AppText variant="body" tone="muted" style={{ marginTop: 8 }}>
                    {selected.description}
                  </AppText>
                )}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 }}>
                  <AppText variant="title">₹{selected.price * selQty}</AppText>
                  <QtyStepper quantity={selQty} onChange={(d) => setSelQty((q) => Math.max(1, q + d))} />
                </View>
                <PaperButton
                  mode="contained"
                  disabled={!selected.isAvailable || !restaurant.isOpen}
                  onPress={() => { quickAdd(selected, selQty); setSelected(null); }}
                  style={{ marginTop: 16 }}
                  contentStyle={{ minHeight: 48 }}
                >
                  Add {selQty > 1 ? `${selQty} ` : ''}to cart • ₹{selected.price * selQty}
                </PaperButton>
              </View>
            </View>
          )}
        </Modal>
      </Portal>
    </View>
  );
}
