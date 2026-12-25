import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import appConfig from '../../app.json';

// REST, checkout and Socket.IO share the same origin on every platform.
export const BASE_URL = appConfig.expo.extra.apiUrl;

export const api = axios.create({ baseURL: `${BASE_URL}/api`, timeout: 120000 });

// Log base URL once for debugging Network Error
console.log('[EasyCart Restaurant] API BASE_URL:', BASE_URL);

// ---- session helpers (access + rotating refresh tokens) ----
export const getAccessToken = () => AsyncStorage.getItem('token');
export const getRefreshToken = () => AsyncStorage.getItem('refreshToken');
export async function saveSession(token: string, refreshToken?: string, user?: any) {
  await AsyncStorage.setItem('token', token);
  if (refreshToken) await AsyncStorage.setItem('refreshToken', refreshToken);
  if (user !== undefined) await AsyncStorage.setItem('user', JSON.stringify(user));
}
export async function clearSession() {
  await AsyncStorage.multiRemove(['token', 'refreshToken', 'user']);
}

// Auth-loss subscribers (e.g. App root signs the user out when refresh dies)
type AuthLostHandler = () => void;
const authLostHandlers = new Set<AuthLostHandler>();
export const onAuthLost = (h: AuthLostHandler) => {
  authLostHandlers.add(h);
  return () => { authLostHandlers.delete(h); };
};
const emitAuthLost = () => authLostHandlers.forEach((h) => { try { h(); } catch {} });

// Single-flight refresh: concurrent 401s share one /refresh-token call
let refreshPromise: Promise<string | null> | null = null;
async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const rt = await getRefreshToken();
        if (!rt) return null;
        const { data } = await axios.post(`${BASE_URL}/api/auth/refresh-token`, { refreshToken: rt }, { timeout: 120000 });
        if (!data?.token) return null;
        await saveSession(data.token, data.refreshToken);
        return data.token as string;
      } catch {
        return null;
      } finally {
        setTimeout(() => { refreshPromise = null; }, 0);
      }
    })();
  }
  return refreshPromise;
}

api.interceptors.request.use(async (config) => {
  const token = await getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original: any = error.config || {};
    const status = error.response?.status;
    const url: string = original.url || '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register') || url.includes('/auth/restaurant/') || url.includes('/auth/refresh-token');
    if (status === 401 && !original._retried && !isAuthCall) {
      original._retried = true;
      const fresh = await refreshAccessToken();
      if (fresh) {
        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${fresh}`;
        return api(original);
      }
      // Refresh dead (rotated elsewhere / password changed / revoked) → sign out
      await clearSession();
      emitAuthLost();
    }
    return Promise.reject(error);
  }
);
