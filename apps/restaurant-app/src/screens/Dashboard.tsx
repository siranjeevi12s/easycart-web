import { ErrorBox } from '../components/ErrorBox';
import { useCallback, useContext, useEffect, useState } from 'react';
import { Alert, RefreshControl, View } from 'react-native';
import { ActivityIndicator, useTheme } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { io } from 'socket.io-client';
import { api, BASE_URL } from '../services/api';
import { AuthContext } from '../context/AppContext';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { AppCard } from '../components/AppCard';
import { OrderCard, canCancelOrder } from '../components/OrderCard';
import { QRScanner } from '../components/QRScanner';
import { EmptyState } from '../components/EmptyState';
import { useSnackbar } from '../components/Snackbar';

export default function Dashboard() {
  const theme = useTheme();
  const { user } = useContext(AuthContext);
  const { show } = useSnackbar();
  const [failed, setFailed] = useState(false);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [scanTarget, setScanTarget] = useState<any | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      const { data } = await api.get('/orders');
      if (!Array.isArray(data)) throw new Error();
      setOrders(data.filter(o => o?._id));
      setFailed(false);
    } catch (e: any) {
      setFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Real-time: join each owned restaurant room, refetch + alert on new orders
  useEffect(() => {
    let socket: any;
    let closed = false;
    (async () => {
      const token = await AsyncStorage.getItem('token');
      if (closed) return;
      socket = io(BASE_URL, { auth: { token }, transports: ['websocket', 'polling'] });
      try {
        const { data } = await api.get('/restaurants/my');
        (data || []).forEach((r: any) => socket.emit('join:restaurant', r._id));
      } catch {}
      socket.on('order:new', (order: any) => {
        fetchOrders();
        show(`New order ${order.orderNumber} — ₹${order.totalAmount}`);
        Alert.alert('New order', `${order.orderNumber} — ₹${order.totalAmount} — ${order.items?.length || 0} items (PAID)`);
      });
      socket.on('order:update', (order: any) => {
        fetchOrders();
        if (order.orderStatus === 'CANCELLED') show(`Order ${order.orderNumber} cancelled`);
      });
    })();
    return () => { closed = true; socket?.disconnect(); };
  }, [fetchOrders, show]);

  const act = async (id: string, status: string) => {
    try {
      await api.patch(`/orders/${id}/status`, { status });
      fetchOrders();
      if (status === 'READY') show('Order marked READY — customer notified');
    } catch (e: any) {
      Alert.alert('Update failed', e.response?.data?.message || `Failed to update to ${status}`);
    }
  };

  const pickup = async (id: string, code: string) => {
    if (!code) return Alert.alert('Pickup code', 'Enter customer order code #FD-xxxx');
    try {
      await api.post(`/orders/${id}/pickup`, { orderNumber: code, qrData: code });
      show('Pickup verified — order completed');
      fetchOrders();
    } catch (e: any) {
      Alert.alert('Verification failed', e.response?.data?.message || 'Check code');
    }
  };

  const cancel = (order: any) => {
    if (!canCancelOrder(order.orderStatus)) return;
    Alert.alert('Cancel order', `Cancel ${order.orderNumber}?`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Cancel order',
        style: 'destructive',
        onPress: async () => {
          setCancellingId(order._id);
          try {
            await api.patch(`/orders/${order._id}/status`, { status: 'CANCELLED' });
            show(`Order ${order.orderNumber} cancelled`);
            fetchOrders();
          } catch (e: any) {
            Alert.alert('Cancellation failed', e.response?.data?.message || 'Order may have moved to Preparing');
          } finally {
            setCancellingId(null);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <Screen scroll={false} style={{ justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </Screen>
    );
  }

  const stats = {
    fresh: orders.filter((o) => o.orderStatus === 'PAID').length,
    preparing: orders.filter((o) => ['ACCEPTED', 'PREPARING'].includes(o.orderStatus)).length,
    ready: orders.filter((o) => o.orderStatus === 'READY').length,
  };
  const active = orders.filter((o) => ['PAID', 'ACCEPTED', 'PREPARING', 'READY'].includes(o.orderStatus)).slice(0, 6);

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchOrders(); }} />}>
      <View>
        <AppText variant="title">Kitchen overview</AppText>
        <AppText variant="body" tone="muted" style={{ marginBottom: 16 }}>
          Accept paid orders, then mark each meal ready for pickup.
        </AppText>

        {failed && <ErrorBox message="Couldn’t refresh orders" detail="Counts may be out of date." onRetry={fetchOrders} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
          <AppCard style={{ flex: 1, minWidth: 96 }}><AppText variant="display" tone="primary">{failed ? '—' : stats.fresh}</AppText><AppText variant="caption" tone="muted">New</AppText></AppCard>
          <AppCard style={{ flex: 1, minWidth: 96 }}><AppText variant="display">{failed ? '—' : stats.preparing}</AppText><AppText variant="caption" tone="muted">Preparing</AppText></AppCard>
          <AppCard style={{ flex: 1, minWidth: 96 }}><AppText variant="display" tone="success">{failed ? '—' : stats.ready}</AppText><AppText variant="caption" tone="muted">Ready</AppText></AppCard>
        </View>

        <AppText variant="heading" style={{ marginTop: 12, marginBottom: 8 }}>Latest active orders</AppText>
        {!failed && active.length === 0 && (
          <EmptyState icon="receipt-text-outline" message="No active orders" hint="New pre-paid orders will appear here instantly." />
        )}
        {active.map((o) => (
          <OrderCard key={o._id} order={o} onStatus={act} onPickup={pickup} onCancel={cancel} onScanRequest={setScanTarget} cancellingId={cancellingId} />
        ))}
        <AppText variant="caption" tone="muted" style={{ marginTop: 8, marginBottom: 8 }}>
          Pull down to refresh. Open Orders to see the full queue.
        </AppText>
      </View>
      <QRScanner
        visible={!!scanTarget}
        orderNumber={scanTarget?.orderNumber || ''}
        onClose={() => setScanTarget(null)}
        onScan={(data) => {
          const t = scanTarget;
          setScanTarget(null);
          if (t) pickup(t._id, data);
        }}
      />
    </Screen>
  );
}
