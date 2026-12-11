import '@/global.css';

import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { theme } from '@/lib/theme';

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS !== 'web' || document.getElementById('lsj-google-fonts')) {
      return;
    }

    const preconnect = document.createElement('link');
    preconnect.rel = 'preconnect';
    preconnect.href = 'https://fonts.googleapis.com';
    document.head.appendChild(preconnect);

    const fontStylesheet = document.createElement('link');
    fontStylesheet.id = 'lsj-google-fonts';
    fontStylesheet.rel = 'stylesheet';
    fontStylesheet.href =
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap';
    document.head.appendChild(fontStylesheet);
  }, []);

  return (
    <AuthProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.papel },
        }}>
        <Stack.Screen
          name="(tabs)"
          options={{ title: 'LSJ Campus Living · Alojamiento cerca de tu campus' }}
        />
        <Stack.Screen name="(auth)" options={{ title: 'Acceso · LSJ Campus Living' }} />
        <Stack.Screen name="favorites" options={{ title: 'Mis favoritos · LSJ' }} />
        <Stack.Screen name="listings/[id]" options={{ title: 'Alojamiento · LSJ' }} />
        <Stack.Screen name="messages/[id]" options={{ title: 'Conversación · LSJ' }} />
        <Stack.Screen name="auth/callback" options={{ title: 'Acceso seguro · LSJ' }} />
        <Stack.Screen name="owner/listings" options={{ title: 'Mis alojamientos · LSJ' }} />
        <Stack.Screen name="owner/publish" options={{ title: 'Publicar alojamiento · LSJ' }} />
        <Stack.Screen name="admin" options={{ title: 'Administración · LSJ' }} />
        <Stack.Screen name="legal/terms" options={{ title: 'Términos y condiciones · LSJ' }} />
        <Stack.Screen name="legal/privacy" options={{ title: 'Privacidad · LSJ' }} />
        <Stack.Screen name="legal/cookies" options={{ title: 'Cookies · LSJ' }} />
      </Stack>
    </AuthProvider>
  );
}
