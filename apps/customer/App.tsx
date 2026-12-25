import { StatusBar } from 'react-native';
import { useEffect, useState, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, ActivityIndicator, Alert, TouchableOpacity } from 'react-native';
import { useTheme, Icon } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { io } from 'socket.io-client';
import { BASE_URL, onAuthLost } from './src/services/api';
import { AppThemeProvider, useNavTheme } from './src/theme/ThemeContext';
import { SnackProvider } from './src/components/Snackbar';
import { AppText } from './src/components/AppText';

import SplashScreen from './src/screens/Splash';
import OnboardingScreen from './src/screens/Onboarding';
import LoginScreen from './src/screens/Login';
import RegisterScreen from './src/screens/Register';
import HomeScreen from './src/screens/Home';
import RestaurantScreen from './src/screens/Restaurant';
import CartScreen from './src/screens/Cart';
import { Screen } from './src/components/Screen';
import { EmptyState } from './src/components/EmptyState';
import { AppButton } from './src/components/AppButton';
import OrderTrackingScreen from './src/screens/OrderTracking';
import OrderHistoryScreen from './src/screens/OrderHistory';
import ProfileScreen from './src/screens/Profile';
import PrivacyPolicyScreen from './src/screens/PrivacyPolicy';
import { AuthContext, CartContext } from './src/context/AppContext';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function CheckoutPaused({ navigation }: { navigation: any }) {
  return (
    <Screen>
      <EmptyState icon="cart-outline" message="Checkout is paused" hint="You can still edit your cart. No order will be placed or payment taken." />
      <AppButton title="View cart" onPress={() => navigation.navigate('Main', { screen: 'Cart' })} />
    </Screen>
  );
}

const TAB_ICONS: Record<string, string> = {
  Home: 'home',
  Cart: 'cart',
  Orders: 'package-variant',
  Profile: 'account',
};

function Tabs() {
  const theme = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.onSurface,
        tabBarHideOnKeyboard: true,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.outline },
        tabBarIcon: ({ color, focused }) => (
          <View style={{ width: 44, height: 28, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
            backgroundColor: focused ? theme.colors.primary : 'transparent' }}>
            <Icon source={TAB_ICONS[route.name] || 'circle'} size={21} color={focused ? theme.colors.onPrimary : color} />
          </View>
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Cart" component={CartScreen} />
      <Tab.Screen name="Orders" component={OrderHistoryScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const CART_KEY = 'easycart_cart';

function InnerApp() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<{ restaurantId: string | null; items: any[] }>({ restaurantId: null, items: [] });
  const [readyNoti, setReadyNoti] = useState<any | null>(null);
  const navigationRef = useRef<any>(null);
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const navTheme = useNavTheme();

  useEffect(() => {
    (async () => {
      const token = await AsyncStorage.getItem('token');
      const u = await AsyncStorage.getItem('user');
      if (token && u) {
        try { setUser(JSON.parse(u)); } catch { setUser(null); }
      }
      try {
        const saved = await AsyncStorage.getItem(CART_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && Array.isArray(parsed.items)) setCart({ ...parsed, items: parsed.items.filter((i: any) => i?._id && i.name && Number.isFinite(i.price) && Number.isInteger(i.quantity) && i.quantity > 0) });
        }
      } catch {}
    })().catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  // Persist cart across sessions (restored above on boot)
  useEffect(() => {
    if (!loading) AsyncStorage.setItem(CART_KEY, JSON.stringify(cart)).catch(() => {});
  }, [cart, loading]);

  // Refresh token died (rotated elsewhere / revoked) → drop to login
  useEffect(() => onAuthLost(() => setUser(null)), []);

  // Global real-time notifications for customer: order received by restaurant is server-side, but customer cares about READY
  useEffect(() => {
    if (!user) return;
    let socket: any;
    (async () => {
      const token = await AsyncStorage.getItem('token');
      socket = io(BASE_URL, { auth: { token }, transports: ['websocket', 'polling'] });
      const customerId = user.id || user._id;
      socket.emit('join:customer', customerId);
      socket.on('order:ready', (order: any) => {
        setReadyNoti(order);
        Alert.alert('Order Ready!', `Order ${order.orderNumber} is READY for pickup — please visit the restaurant.`, [
          { text: 'Track', onPress: () => navigationRef.current?.navigate('OrderTracking', { orderId: order._id }) },
          { text: 'OK' },
        ]);
        // auto-hide banner after 8s
        setTimeout(() => setReadyNoti(null), 8000);
      });
      socket.on('order:paid', (order: any) => {
        Alert.alert('Payment confirmed', `Order ${order.orderNumber} is paid — restaurant will start preparing.`);
      });
      socket.on('order:update', (order: any) => {
        if (order.orderStatus === 'READY') {
          setReadyNoti(order);
          setTimeout(() => setReadyNoti(null), 8000);
        }
      });
    })();
    return () => { socket?.disconnect(); };
  }, [user]);

  // Multi-seller cart: items from different restaurants coexist, stamped
  // with their restaurant. Checkout splits them into one order per seller.
  const addToCart = (restaurantId: string, item: any, restaurantName?: string) => {
    setCart((prev) => {
      const existing = prev.items.find((i: any) => i._id === item._id);
      if (existing) {
        return { ...prev, restaurantId: prev.restaurantId || restaurantId, items: prev.items.map((i: any) => (i._id === item._id ? { ...i, quantity: i.quantity + 1 } : i)) };
      }
      return {
        restaurantId: prev.restaurantId || restaurantId,
        items: [...prev.items, { ...item, quantity: 1, restaurantId, restaurantName: restaurantName || item.restaurantName }],
      };
    });
  };
  const clearCart = () => setCart({ restaurantId: null, items: [] });

  if (loading)
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      <CartContext.Provider value={{ cart, addToCart, clearCart, setCart }}>
        <StatusBar barStyle={navTheme.dark ? "light-content" : "dark-content"} />
        <NavigationContainer ref={navigationRef} theme={navTheme}>
          {readyNoti && (
            <TouchableOpacity
              style={{ backgroundColor: '#218653', padding: 12, alignItems: 'center', paddingTop: insets.top + 12 }}
              activeOpacity={0.9}
              onPress={() => navigationRef.current?.navigate('OrderTracking', { orderId: readyNoti._id })}
              accessibilityRole="button"
              accessibilityLabel={`Order ${readyNoti.orderNumber} is ready, tap to track`}
            >
              <AppText variant="bodyBold" tone="onPrimary">
                Order {readyNoti.orderNumber} is READY!
              </AppText>
              <AppText variant="caption" tone="onPrimary">
                Tap to track • Please visit restaurant for pickup
              </AppText>
            </TouchableOpacity>
          )}
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            {!user ? (
              <>
                <Stack.Screen name="Splash" component={SplashScreen} />
                <Stack.Screen name="Onboarding" component={OnboardingScreen} />
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="Register" component={RegisterScreen} />
              </>
            ) : (
              <>
                <Stack.Screen name="Main" component={Tabs} />
                <Stack.Screen name="Restaurant" component={RestaurantScreen} options={{ headerShown: true, title: 'Menu' }} />
                <Stack.Screen name="Checkout" component={CheckoutPaused} options={{ headerShown: true, title: 'Checkout' }} />
                <Stack.Screen name="Payment" component={CheckoutPaused} options={{ headerShown: true, title: 'Secure Payment' }} />
                <Stack.Screen name="OrderTracking" component={OrderTrackingScreen} options={{ headerShown: true, title: 'Track Order' }} />
                <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} options={{ headerShown: true, title: "Privacy policy" }} />
              </>
            )}
          </Stack.Navigator>
        </NavigationContainer>
      </CartContext.Provider>
    </AuthContext.Provider>
  );
}

function App() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <SnackProvider>
          <InnerApp />
        </SnackProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

export default App;
