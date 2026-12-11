import { Link, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { getAuthErrorMessage, getFieldErrors, loginSchema } from '@/features/auth/schemas';
import { GoogleAuthButton } from '@/features/auth/GoogleAuthButton';
import { supabase } from '@/lib/supabase';
import { BrandMark } from '@/components/BrandMark';
import { typography } from '@/lib/theme';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setFieldErrors({});
    setErrorMessage(null);
    const validation = loginSchema.safeParse({ email: email.trim(), password });
    if (!validation.success) {
      setFieldErrors(getFieldErrors(validation.error.issues));
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword(validation.data);
      if (error) {
        setErrorMessage(getAuthErrorMessage(error.message));
        return;
      }

      router.replace('/(tabs)');
    } catch {
      setErrorMessage('No se pudo iniciar sesión. Comprueba tu conexión e inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-lloa-canvas" keyboardShouldPersistTaps="handled">
      <View className="mx-auto w-full max-w-lg flex-1 justify-center px-6 py-12">
        <Link href="/(tabs)" className="flex-row items-center gap-3">
          <BrandMark />
          <View>
            <Text className="text-lg font-bold text-midnight" style={{ fontFamily: typography.display }}>
              LSJ Campus Living
            </Text>
            <Text className="text-xs text-slate-600">Tu familia lejos de casa</Text>
          </View>
        </Link>
        <Text className="mt-8 text-3xl font-bold text-lloa-navy">Bienvenido de nuevo</Text>
        <Text className="mt-2 text-base text-slate-600">Accede a tu cuenta para continuar.</Text>

        <Text className="mb-2 mt-8 font-medium text-lloa-navy">Correo electrónico</Text>
        <TextInput
          accessibilityLabel="Correo electrónico"
          autoCapitalize="none"
          autoComplete="email"
          className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-base text-slate-900"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="tu@correo.com"
          value={email}
        />
        {fieldErrors.email ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.email}</Text> : null}

        <Text className="mb-2 mt-5 font-medium text-lloa-navy">Contraseña</Text>
        <TextInput
          accessibilityLabel="Contraseña"
          autoComplete="current-password"
          className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-base text-slate-900"
          onChangeText={setPassword}
          placeholder="Tu contraseña"
          secureTextEntry
          value={password}
        />
        {fieldErrors.password ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.password}</Text> : null}
        <Link href="/(auth)/forgot-password" className="mt-3 self-end text-sm font-semibold text-lloa-teal">
          ¿Olvidaste tu contraseña?
        </Link>

        {errorMessage ? <Text className="mt-4 text-sm text-red-700">{errorMessage}</Text> : null}
        <Pressable
          accessibilityRole="button"
          className="mt-7 min-h-14 items-center justify-center rounded-2xl bg-volt px-5 py-4"
          disabled={submitting}
          onPress={handleSubmit}>
          {submitting ? <ActivityIndicator color="#101428" /> : <Text className="font-semibold text-midnight">Iniciar sesión</Text>}
        </Pressable>
        <View className="mt-5 flex-row items-center gap-3">
          <View className="h-px flex-1 bg-slate-200" />
          <Text className="text-sm text-slate-500">o continúa con</Text>
          <View className="h-px flex-1 bg-slate-200" />
        </View>
        <GoogleAuthButton intent="login" />
        <Text className="mt-6 text-center text-slate-600">
          ¿Aún no tienes cuenta?{' '}
          <Link href="/(auth)/register" className="font-semibold text-lloa-teal">
            Regístrate
          </Link>
        </Text>
      </View>
    </ScrollView>
  );
}
