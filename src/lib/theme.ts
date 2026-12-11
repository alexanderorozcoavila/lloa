import { Platform } from 'react-native';

export const theme = {
  midnight: '#101428',
  volt: '#C8F031',
  papel: '#F6F4EE',
  niebla: '#8C93B3',
} as const;

export const typography = {
  display: Platform.select({ web: 'Space Grotesk', default: 'sans-serif' }) ?? 'sans-serif',
  body: Platform.select({ web: 'Inter', default: 'sans-serif' }) ?? 'sans-serif',
} as const;
