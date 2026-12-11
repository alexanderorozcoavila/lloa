import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';

import { useAuth } from '@/features/auth/AuthProvider';
import {
  finishGoogleAuthentication,
  type GoogleAuthIntent,
  type GoogleRegistrationRole,
} from '@/features/auth/googleOAuth';
import { getUserFacingError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

type GoogleAuthButtonProps = {
  intent: GoogleAuthIntent;
  acceptedTerms?: boolean;
  role?: GoogleRegistrationRole;
};

function getCallbackCode(url: string) {
  const parsedUrl = new URL(url);
  const authError = parsedUrl.searchParams.get('error_description') ?? parsedUrl.searchParams.get('error');
  if (authError) {
    throw new Error(authError);
  }

  const code = parsedUrl.searchParams.get('code');
  if (!code) {
    throw new Error('Google no devolvió el código de autenticación. Inténtalo de nuevo.');
  }

  return code;
}

export function GoogleAuthButton({
  intent,
  acceptedTerms = true,
  role = 'student',
}: GoogleAuthButtonProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { refreshProfile } = useAuth();

  const handleGoogleAuth = async () => {
    setErrorMessage(null);
    if (intent === 'register' && !acceptedTerms) {
      setErrorMessage('Acepta las condiciones de uso y la política de privacidad para continuar.');
      return;
    }

    setSubmitting(true);
    try {
      const redirectTo = Linking.createURL('auth/callback', {
        ...(Platform.OS !== 'web' ? { scheme: 'lloaapp' } : {}),
        queryParams: { intent, role },
      });
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== 'web',
        },
      });

      if (error) {
        throw error;
      }

      if (Platform.OS === 'web') {
        if (!data.url) {
          throw new Error('No se pudo iniciar el acceso con Google. Inténtalo de nuevo.');
        }
        return;
      }

      if (!data.url) {
        throw new Error('Supabase no devolvió la dirección de acceso de Google.');
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') {
        return;
      }

      const code = getCallbackCode(result.url);
      const { data: sessionData, error: sessionError } = await supabase.auth.exchangeCodeForSession(code);
      if (sessionError) {
        throw sessionError;
      }

      if (!sessionData.user) {
        throw new Error('No se pudo recuperar el usuario autenticado.');
      }

      await finishGoogleAuthentication(sessionData.user, intent, role);
      await refreshProfile();
      router.replace('/(tabs)');
    } catch (error) {
      console.error('Google authentication failed.', error);
      setErrorMessage(
        getUserFacingError(error, 'No se pudo completar el acceso con Google. Inténtalo de nuevo.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="mt-5">
      <Pressable
        accessibilityRole="button"
        className="min-h-14 flex-row items-center justify-center gap-3 rounded-2xl border border-slate-300 bg-white px-5 py-4"
        disabled={submitting}
        onPress={handleGoogleAuth}>
        {submitting ? (
          <ActivityIndicator color="#0F2942" />
        ) : (
          <>
            <Ionicons color="#4285F4" name="logo-google" size={20} />
            <Text className="font-semibold text-lloa-navy">
              {intent === 'register' ? 'Continuar con Google' : 'Iniciar sesión con Google'}
            </Text>
          </>
        )}
      </Pressable>
      {errorMessage ? <Text className="mt-3 text-sm text-red-700">{errorMessage}</Text> : null}
    </View>
  );
}
