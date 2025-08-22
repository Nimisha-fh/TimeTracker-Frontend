import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// 🔥 SECURITY: Secure token storage with fallback
// Uses expo-secure-store (Keychain on iOS, Keystore on Android) when available
// Falls back to AsyncStorage with warning for development/testing

const TOKEN_KEYS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
} as const;

class SecureTokenStorage {
  private isSecureStoreAvailable: boolean = false;

  constructor() {
    this.checkSecureStoreAvailability();
  }

  private async checkSecureStoreAvailability(): Promise<void> {
    try {
      // Test if SecureStore is available
      await SecureStore.isAvailableAsync();
      this.isSecureStoreAvailable = true;
    } catch (error) {
      console.warn('⚠️ SecureStore not available, falling back to AsyncStorage');
      this.isSecureStoreAvailable = false;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    try {
      if (this.isSecureStoreAvailable) {
        await SecureStore.setItemAsync(key, value);
      } else {
        await AsyncStorage.setItem(key, value);
      }
    } catch (error) {
      console.error(`Error storing ${key}:`, error);
      throw error;
    }
  }

  async getItem(key: string): Promise<string | null> {
    try {
      if (this.isSecureStoreAvailable) {
        return await SecureStore.getItemAsync(key);
      } else {
        return await AsyncStorage.getItem(key);
      }
    } catch (error) {
      console.error(`Error retrieving ${key}:`, error);
      return null;
    }
  }

  async removeItem(key: string): Promise<void> {
    try {
      if (this.isSecureStoreAvailable) {
        await SecureStore.deleteItemAsync(key);
      } else {
        await AsyncStorage.removeItem(key);
      }
    } catch (error) {
      console.error(`Error removing ${key}:`, error);
      // Don't throw error here as we want to clear tokens even if there's an error
    }
  }

  async multiRemove(keys: string[]): Promise<void> {
    try {
      if (this.isSecureStoreAvailable) {
        await Promise.all(keys.map(key => SecureStore.deleteItemAsync(key)));
      } else {
        await AsyncStorage.multiRemove(keys);
      }
    } catch (error) {
      console.error('Error removing multiple items:', error);
      // Don't throw error here as we want to clear tokens even if there's an error
    }
  }

  // 🔥 SECURITY: Token-specific methods with validation
  async setAccessToken(token: string): Promise<void> {
    if (!token || typeof token !== 'string') {
      throw new Error('Invalid access token');
    }
    await this.setItem(TOKEN_KEYS.ACCESS_TOKEN, token);
  }

  async setRefreshToken(token: string): Promise<void> {
    if (!token || typeof token !== 'string') {
      throw new Error('Invalid refresh token');
    }
    await this.setItem(TOKEN_KEYS.REFRESH_TOKEN, token);
  }

  async getAccessToken(): Promise<string | null> {
    return await this.getItem(TOKEN_KEYS.ACCESS_TOKEN);
  }

  async getRefreshToken(): Promise<string | null> {
    return await this.getItem(TOKEN_KEYS.REFRESH_TOKEN);
  }

  async clearTokens(): Promise<void> {
    await this.multiRemove([TOKEN_KEYS.ACCESS_TOKEN, TOKEN_KEYS.REFRESH_TOKEN]);
  }

  async hasTokens(): Promise<{ hasAccessToken: boolean; hasRefreshToken: boolean }> {
    const [accessToken, refreshToken] = await Promise.all([
      this.getAccessToken(),
      this.getRefreshToken(),
    ]);

    return {
      hasAccessToken: !!accessToken,
      hasRefreshToken: !!refreshToken,
    };
  }
}

// 🔥 SECURITY: Export singleton instance
export const secureTokenStorage = new SecureTokenStorage();
export default secureTokenStorage;
