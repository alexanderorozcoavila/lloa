import { Link, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import {
  getAuthErrorMessage,
  getFieldErrors,
  registerSchema,
  type RegisterFormValues,
} from '@/features/auth/schemas';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

const roleOptions = [
  { value: 'student', label: 'Busco alojamiento' },
  { value: 'owner', label: 'Ofrezco alojamiento' },
  { value: 'sponsor', label: 'Quiero apoyar estudiantes' },
] as const;

const initialValues: RegisterFormValues = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  initialRole: 'student',
  acceptTerms: false,
};

export default function RegisterScreen() {
  const [values, setValues] = useState<RegisterFormValues>(initialValues);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { refreshProfile } = useAuth();

  const updateValue = <K extends keyof RegisterFormValues>(key: K, value: RegisterFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async () => {
    setFieldErrors({});
    setErrorMessage(null);
    setSuccessMessage(null);
    const validation = registerSchema.safeParse({ ...values, email: values.email.trim() });
    if (!validation.success) {
      setFieldErrors(getFieldErrors(validation.error.issues));
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: validation.data.email,
        password: validation.data.password,
        options: { data: { full_name: validation.data.fullName } },
      });

      if (error) {
        setErrorMessage(getAuthErrorMessage(error.message));
        return;
      }

      if (!data.session || !data.user) {
        setSuccessMessage('Revisa tu correo para confirmar la cuenta y poder iniciar sesión.');
        return;
      }

      if (validation.data.initialRole !== 'student') {
        const { error: roleError } = await supabase.rpc('enable_user_role', {
          target_role: validation.data.initialRole,
        });
        if (roleError) {
          setErrorMessage(getAuthErrorMessage(roleError.message));
          return;
        }
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ terms_accepted_at: new Date().toISOString() })
        .eq('id', data.user.id);

      if (profileError) {
        setErrorMessage('La cuenta se creó, pero no se pudo guardar la aceptación de las condiciones.');
        return;
      }

      await refreshProfile();
      router.replace('/(tabs)');
    } catch {
      setErrorMessage('La cuenta se creó, pero no se completó el registro. Inicia sesión e inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-lloa-canvas" keyboardShouldPersistTaps="handled">
      <View className="mx-auto w-full max-w-lg flex-1 px-6 py-10">
        <Link href="/(tabs)" className="text-sm font-semibold text-lloa-teal">
          LLOA · Alcoy
        </Link>
        <Text className="mt-7 text-3xl font-bold text-lloa-navy">Crea tu cuenta</Text>
        <Text className="mt-2 text-base text-slate-600">Forma parte de la comunidad LLOA.</Text>

        <Text className="mb-2 mt-7 font-medium text-lloa-navy">Nombre completo</Text>
        <TextInput
          accessibilityLabel="Nombre completo"
          autoComplete="name"
          className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-base text-slate-900"
          onChangeText={(value) => updateValue('fullName', value)}
          placeholder="Tu nombre"
          value={values.fullName}
        />
        {fieldErrors.fullName ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.fullName}</Text> : null}

        <Text className="mb-2 mt-4 font-medium text-lloa-navy">Correo electrónico</Text>
        <TextInput
          accessibilityLabel="Correo electrónico"
          autoCapitalize="none"
          autoComplete="email"
          className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-base text-slate-900"
          keyboardType="email-address"
          onChangeText={(value) => updateValue('email', value)}
          placeholder="tu@correo.com"
          value={values.email}
        />
        {fieldErrors.email ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.email}</Text> : null}

        <Text className="mb-2 mt-4 font-medium text-lloa-navy">Contraseña</Text>
        <TextInput
          accessibilityLabel="Contraseña"
          autoComplete="new-password"
          className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-base text-slate-900"
          onChangeText={(value) => updateValue('password', value)}
          placeholder="Al menos 8 caracteres"
          secureTextEntry
          value={values.password}
        />
        {fieldErrors.password ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.password}</Text> : null}

        <Text className="mb-2 mt-4 font-medium text-lloa-navy">Confirmar contraseña</Text>
        <TextInput
          accessibilityLabel="Confirmar contraseña"
          autoComplete="new-password"
          className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-base text-slate-900"
          onChangeText={(value) => updateValue('confirmPassword', value)}
          placeholder="Repite tu contraseña"
          secureTextEntry
          value={values.confirmPassword}
        />
        {fieldErrors.confirmPassword ? (
          <Text className="mt-1 text-sm text-red-700">{fieldErrors.confirmPassword}</Text>
        ) : null}

        <Text className="mb-3 mt-6 font-medium text-lloa-navy">¿Cómo quieres usar LLOA?</Text>
        <View className="gap-2">
          {roleOptions.map(({ value, label }) => {
            const selected = values.initialRole === value;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                className={`rounded-2xl border px-4 py-4 ${selected ? 'border-lloa-teal bg-teal-50' : 'border-slate-200 bg-white'}`}
                key={value}
                onPress={() => updateValue('initialRole', value)}>
                <Text className={`font-medium ${selected ? 'text-lloa-teal' : 'text-slate-700'}`}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {fieldErrors.initialRole ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.initialRole}</Text> : null}

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: values.acceptTerms }}
          className="mt-5 flex-row items-start gap-3"
          onPress={() => updateValue('acceptTerms', !values.acceptTerms)}>
          <View className={`mt-0.5 h-5 w-5 rounded border ${values.acceptTerms ? 'border-lloa-teal bg-lloa-teal' : 'border-slate-400 bg-white'}`}>
            {values.acceptTerms ? <Text className="text-center text-sm font-bold text-white">✓</Text> : null}
          </View>
          <Text className="flex-1 text-sm leading-5 text-slate-600">
            Acepto las condiciones de uso y la política de privacidad.
          </Text>
        </Pressable>
        {fieldErrors.acceptTerms ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.acceptTerms}</Text> : null}

        {errorMessage ? <Text className="mt-4 text-sm text-red-700">{errorMessage}</Text> : null}
        {successMessage ? <Text className="mt-4 text-sm text-teal-800">{successMessage}</Text> : null}
        <Pressable
          accessibilityRole="button"
          className="mt-6 min-h-14 items-center justify-center rounded-2xl bg-lloa-teal px-5 py-4"
          disabled={submitting}
          onPress={handleSubmit}>
          {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text className="font-semibold text-white">Crear cuenta</Text>}
        </Pressable>
        <Text className="mt-6 text-center text-slate-600">
          ¿Ya tienes cuenta?{' '}
          <Link href="/(auth)/login" className="font-semibold text-lloa-teal">
            Inicia sesión
          </Link>
        </Text>
      </View>
    </ScrollView>
  );
}
