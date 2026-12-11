import { useLocalSearchParams, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import {
  finishGoogleAuthentication,
  type GoogleAuthIntent,
  type GoogleRegistrationRole,
} from '@/features/auth/googleOAuth';
import { getUserFacingError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

function getValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function isGoogleAuthIntent(value: string | undefined): value is GoogleAuthIntent {
  return value === 'login' || value === 'register';
}

function isRegistrationRole(value: string | undefined): value is GoogleRegistrationRole {
  return value === 'student' || value === 'owner' || value === 'sponsor';
}

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ intent?: string | string[]; role?: string | string[] }>();
  const [errorMessage, setErrorMessage] = useState<string | null>(
    Platform.OS === 'web' ? null : 'Este enlace de retorno no es válido en este dispositivo.',
  );
  const { refreshProfile } = useAuth();

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    let active = true;

    const completeAuthentication = async () => {
      try {
        const intentValue = getValue(params.intent);
        const roleValue = getValue(params.role);
        if (!isGoogleAuthIntent(intentValue)) {
          throw new Error('El enlace de acceso no es válido. Inicia sesión de nuevo.');
        }
        if (intentValue === 'register' && !isRegistrationRole(roleValue)) {
          throw new Error('No se pudo validar el tipo de cuenta. Inicia sesión de nuevo.');
        }
        const intent = intentValue;
        const role = isRegistrationRole(roleValue) ? roleValue : 'student';
        const { data, error } = await supabase.auth.getSession();

        if (error) {
          throw error;
        }
        if (!data.session) {
          throw new Error('No se encontró una sesión de Google. Vuelve a intentarlo.');
        }

        await finishGoogleAuthentication(data.session.user, intent, role);
        await refreshProfile();
        if (active) {
          router.replace('/(tabs)');
        }
      } catch (error) {
        console.error('Google authentication callback failed.', error);
        if (active) {
          setErrorMessage(getUserFacingError(error, 'No se pudo completar el acceso con Google.'));
        }
      }
    };

    void completeAuthentication();
    return () => {
      active = false;
    };
  }, [params.intent, params.role, refreshProfile]);

  return (
    <View className="flex-1 items-center justify-center bg-lloa-canvas px-6">
      {errorMessage ? (
        <>
          <Text className="text-center text-lg font-semibold text-lloa-navy">
            No se pudo completar el acceso
          </Text>
          <Text className="mt-3 text-center leading-6 text-red-700">{errorMessage}</Text>
          <Pressable
            accessibilityRole="button"
            className="mt-5 rounded-2xl bg-volt px-5 py-3"
            onPress={() => router.replace('/(auth)/login')}>
            <Text className="font-semibold text-midnight">Volver a iniciar sesión</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color="#0D9488" size="large" />
          <Text className="mt-4 text-center text-base text-slate-600">
            Completando el acceso con Google…
          </Text>
        </>
      )}
    </View>
  );
}
