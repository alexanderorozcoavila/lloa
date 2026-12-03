import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { forgotPasswordSchema, getFieldErrors } from '@/features/auth/schemas';
import { supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setFieldError(null);
    setErrorMessage(null);
    setSent(false);
    const validation = forgotPasswordSchema.safeParse({ email: email.trim() });

    if (!validation.success) {
      setFieldError(getFieldErrors(validation.error.issues).email ?? null);
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(validation.data.email);
      if (error) {
        setErrorMessage('No se pudo enviar el correo. Comprueba la dirección e inténtalo de nuevo.');
        return;
      }

      setSent(true);
    } catch {
      setErrorMessage('No se pudo conectar con el servicio. Inténtalo de nuevo más tarde.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-lloa-canvas" keyboardShouldPersistTaps="handled">
      <View className="mx-auto w-full max-w-lg flex-1 justify-center px-6 py-12">
        <Link href="/(auth)/login" className="text-sm font-semibold text-lloa-teal">
          Volver a iniciar sesión
        </Link>
        <Text className="mt-8 text-3xl font-bold text-lloa-navy">Recupera tu contraseña</Text>
        <Text className="mt-3 text-base leading-6 text-slate-600">
          Te enviaremos un enlace para restablecerla.
        </Text>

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
        {fieldError ? <Text className="mt-1 text-sm text-red-700">{fieldError}</Text> : null}
        {errorMessage ? <Text className="mt-4 text-sm text-red-700">{errorMessage}</Text> : null}
        {sent ? (
          <Text className="mt-4 text-sm leading-5 text-teal-800">
            Si existe una cuenta con ese correo, recibirás un enlace para cambiar tu contraseña.
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          className="mt-7 min-h-14 items-center justify-center rounded-2xl bg-lloa-teal px-5 py-4"
          disabled={submitting}
          onPress={handleSubmit}>
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text className="font-semibold text-white">Enviar enlace de recuperación</Text>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}
