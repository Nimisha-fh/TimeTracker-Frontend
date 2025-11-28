import { createNavigationContainerRef } from '@react-navigation/native';
import type { RootStackParamList } from './types';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export const navigateToMapCreation = () => {
  if (navigationRef.isReady()) {
    navigationRef.navigate('MapCreation');
  } else if (__DEV__) {
    console.warn('⚠️ navigationRef not ready yet; cannot navigate to MapCreation');
  }
};

