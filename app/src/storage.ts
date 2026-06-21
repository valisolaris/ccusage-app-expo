import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import type { Settings } from './types';

const URL_KEY = 'ccusage.baseUrl';
const TOKEN_KEY = 'ccusage_token'; // SecureStore のキー制約(英数 . - _)に適合

// expo-secure-store は Web 非対応。Web(開発フロー)では AsyncStorage にフォールバックする。
const useSecure = Platform.OS !== 'web';

async function getToken(): Promise<string> {
  try {
    if (useSecure) return (await SecureStore.getItemAsync(TOKEN_KEY)) ?? '';
    return (await AsyncStorage.getItem(TOKEN_KEY)) ?? '';
  } catch {
    return '';
  }
}

async function setToken(token: string): Promise<void> {
  const t = token.trim();
  try {
    if (useSecure) {
      if (t) await SecureStore.setItemAsync(TOKEN_KEY, t);
      else await SecureStore.deleteItemAsync(TOKEN_KEY);
    } else {
      if (t) await AsyncStorage.setItem(TOKEN_KEY, t);
      else await AsyncStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // 保存失敗は致命ではない(次回入力で回復可)
  }
}

export async function loadSettings(): Promise<Settings> {
  const baseUrl = (await AsyncStorage.getItem(URL_KEY)) ?? '';
  const token = await getToken();
  return { baseUrl, token };
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(URL_KEY, s.baseUrl.trim());
  await setToken(s.token);
}
