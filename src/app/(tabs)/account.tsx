import { Link } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { getAuthErrorMessage, getFieldErrors, profileSchema } from '@/features/auth/schemas';
import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { LegalFooter } from '@/components/LegalFooter';

const roleLabels = {
  student: 'Estudiante',
  owner: 'Propietario',
  sponsor: 'Padrino',
  admin: 'Administrador',
};

export default function AccountScreen() {
  const { user, profile, roles, loading, authError, enableRole, refreshProfile, signOut } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [profileValues, setProfileValues] = useState({ fullName: '', city: 'Alcoy', phone: '' });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const beginProfileEdit = () => {
    setProfileValues({
      fullName: profile?.full_name ?? '',
      city: profile?.city ?? 'Alcoy',
      phone: profile?.phone ?? '',
    });
    setFieldErrors({});
    setEditing(true);
  };

  const saveProfile = async () => {
    setActionError(null);
    setFieldErrors({});
    if (!user) {
      setActionError('Inicia sesión para editar tu perfil.');
      return;
    }

    const validation = profileSchema.safeParse(profileValues);
    if (!validation.success) {
      setFieldErrors(getFieldErrors(validation.error.issues));
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: validation.data.fullName,
          city: validation.data.city,
          phone: validation.data.phone || null,
        })
        .eq('id', user.id);
      if (error) {
        setActionError('No se pudieron guardar tus datos. Inténtalo de nuevo.');
        return;
      }

      await refreshProfile();
      setEditing(false);
    } catch {
      setActionError('No se pudieron actualizar los datos de tu perfil.');
    } finally {
      setSaving(false);
    }
  };

  const activateOwnerRole = async () => {
    setActionError(null);
    setSaving(true);
    try {
      await enableRole('owner');
    } catch (error) {
      setActionError(getAuthErrorMessage(error instanceof Error ? error.message : ''));
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setActionError(null);
    setSaving(true);
    try {
      await signOut();
    } catch (error) {
      setActionError(getAuthErrorMessage(error instanceof Error ? error.message : ''));
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <ScrollView className="flex-1 bg-lloa-canvas">
        <View className="mx-auto w-full max-w-xl flex-1 justify-center px-6 py-12">
          <View className="rounded-3xl bg-white p-6">
            <Text className="text-2xl font-bold text-lloa-navy">Tu cuenta LSJ</Text>
            <Text className="mt-2 text-base leading-6 text-slate-600">
              Inicia sesión o crea una cuenta para gestionar tus consultas y alojamientos.
            </Text>
            <Link
              href="/(auth)/login"
              className="mt-6 rounded-2xl bg-lloa-teal px-5 py-4 text-center font-semibold text-white">
              Iniciar sesión
            </Link>
            <Link
              href="/(auth)/register"
              className="mt-3 rounded-2xl border border-slate-200 px-5 py-4 text-center font-semibold text-lloa-navy">
              Crear cuenta
            </Link>
          </View>
          <LegalFooter />
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView className="flex-1 bg-lloa-canvas">
      <View className="mx-auto w-full max-w-2xl px-6 py-12">
        <Text className="text-3xl font-bold text-lloa-navy">Mi cuenta</Text>
        {loading ? (
          <ActivityIndicator className="mt-8" color="#0D9488" />
        ) : (
          <View className="mt-6 rounded-3xl bg-white p-6">
            <Text className="text-xl font-semibold text-lloa-navy">
              {profile?.full_name || user.email}
            </Text>
            {profile?.full_name ? <Text className="mt-1 text-slate-500">{user.email}</Text> : null}
            {editing ? (
              <View className="mt-6">
                <Text className="mb-2 font-medium text-lloa-navy">Nombre completo</Text>
                <TextInput
                  accessibilityLabel="Nombre completo"
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900"
                  onChangeText={(fullName) => setProfileValues((current) => ({ ...current, fullName }))}
                  value={profileValues.fullName}
                />
                {fieldErrors.fullName ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.fullName}</Text> : null}

                <Text className="mb-2 mt-4 font-medium text-lloa-navy">Ciudad</Text>
                <TextInput
                  accessibilityLabel="Ciudad"
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900"
                  onChangeText={(city) => setProfileValues((current) => ({ ...current, city }))}
                  value={profileValues.city}
                />
                {fieldErrors.city ? <Text className="mt-1 text-sm text-red-700">{fieldErrors.city}</Text> : null}

                <Text className="mb-2 mt-4 font-medium text-lloa-navy">Teléfono</Text>
                <TextInput
                  accessibilityLabel="Teléfono"
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900"
                  keyboardType="phone-pad"
                  onChangeText={(phone) => setProfileValues((current) => ({ ...current, phone }))}
                  value={profileValues.phone}
                />
                <Pressable
                  accessibilityRole="button"
                  className="mt-5 rounded-2xl bg-lloa-teal px-5 py-4"
                  disabled={saving}
                  onPress={saveProfile}>
                  <Text className="text-center font-semibold text-white">
                    {saving ? 'Guardando…' : 'Guardar cambios'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  className="mt-2 rounded-2xl border border-slate-200 px-5 py-3"
                  onPress={() => setEditing(false)}>
                  <Text className="text-center font-medium text-lloa-navy">Cancelar</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                className="mt-5 self-start rounded-xl border border-slate-200 px-4 py-3"
                onPress={beginProfileEdit}>
                <Text className="font-semibold text-lloa-navy">Editar perfil</Text>
              </Pressable>
            )}
            <Text className="mt-6 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Roles activos
            </Text>
            <View className="mt-3 flex-row flex-wrap gap-2">
              {roles.length ? (
                roles.map((role) => (
                  <Text key={role} className="rounded-full bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800">
                    {roleLabels[role]}
                  </Text>
                ))
              ) : (
                <Text className="text-slate-500">No hay roles activos.</Text>
              )}
            </View>
            {roles.includes('owner') ? (
              <Link
                href="/owner/listings"
                className="mt-6 rounded-2xl bg-lloa-navy px-5 py-4 text-center font-semibold text-white">
                Mis alojamientos (Panel propietario)
              </Link>
            ) : null}
            {roles.includes('admin') ? (
              <Link
                href="/admin"
                className="mt-3 rounded-2xl bg-lloa-navy px-5 py-4 text-center font-semibold text-white">
                Panel de administración
              </Link>
            ) : null}
            <Link
              href="/favorites"
              className="mt-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-center font-semibold text-lloa-navy">
              Mis favoritos
            </Link>
            {!roles.includes('owner') ? (
              <Pressable
                accessibilityRole="button"
                className="mt-6 rounded-2xl bg-lloa-teal px-5 py-4"
                disabled={saving}
                onPress={activateOwnerRole}>
                <Text className="text-center font-semibold text-white">
                  {saving ? 'Guardando…' : 'Activar perfil de propietario'}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              className="mt-3 rounded-2xl border border-slate-200 px-5 py-4"
              disabled={saving}
              onPress={handleSignOut}>
              <Text className="text-center font-semibold text-lloa-navy">Cerrar sesión</Text>
            </Pressable>
          </View>
        )}
        {authError ? <Text className="mt-4 text-red-700">{authError}</Text> : null}
        {actionError ? <Text className="mt-4 text-red-700">{actionError}</Text> : null}
        <LegalFooter />
      </View>
    </ScrollView>
  );
}
