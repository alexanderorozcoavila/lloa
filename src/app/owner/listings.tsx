import { Link } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { BackButton } from '@/components/BackButton';
import { getUserFacingError } from '@/lib/errors';
import { getOwnerInquiryCounts, type OwnerInquiryCounts } from '@/features/messaging/service';
import {
  getMyListings,
  updateListingStatus,
  type ListingWithMedia,
} from '@/features/listings/service';

const statusLabels = {
  active: 'Activo',
  draft: 'Borrador',
  paused: 'Pausado',
  rented: 'Alquilado',
  removed: 'Retirado',
} as const;

export default function OwnerListingsScreen() {
  const { user, roles, loading: authLoading, enableRole } = useAuth();
  const [listings, setListings] = useState<ListingWithMedia[]>([]);
  const [inquiryCounts, setInquiryCounts] = useState<OwnerInquiryCounts>({
    pendingCount: 0,
    countsByListing: {},
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const isOwner = roles.includes('owner');

  const refresh = useCallback(async () => {
    if (!user || !isOwner) {
      setLoading(false);
      setListings([]);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const [myListings, counts] = await Promise.all([
        getMyListings(user.id),
        getOwnerInquiryCounts(user.id),
      ]);
      setListings(myListings);
      setInquiryCounts(counts);
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudieron cargar tus alojamientos.'));
    } finally {
      setLoading(false);
    }
  }, [user, isOwner]);

  useEffect(() => {
    if (authLoading) {
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (active) {
        void refresh();
      }
    });

    return () => {
      active = false;
    };
  }, [authLoading, refresh]);

  const activateOwnerRole = async () => {
    setErrorMessage(null);
    setSaving(true);
    try {
      await enableRole('owner');
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo activar el perfil propietario.'));
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (listing: ListingWithMedia, status: 'active' | 'paused' | 'removed') => {
    setErrorMessage(null);
    setSaving(true);
    try {
      await updateListingStatus(listing.id, status);
      if (status === 'removed') {
        setListings((current) => current.filter(({ id }) => id !== listing.id));
        setRemoveId(null);
      } else {
        setListings((current) =>
          current.map((item) => (item.id === listing.id ? { ...item, status } : item)),
        );
      }
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo actualizar el alojamiento.'));
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-lloa-canvas">
        <BackButton />
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (!user) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-lg rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-2xl font-bold text-lloa-navy">Panel propietario</Text>
          <Text className="mt-3 leading-6 text-slate-600">
            Inicia sesión para gestionar tus alojamientos.
          </Text>
          <Link
            href="/(auth)/login"
            className="mt-6 rounded-2xl bg-lloa-teal px-5 py-4 text-center font-semibold text-white">
            Iniciar sesión
          </Link>
        </View>
      </View>
    );
  }

  if (!isOwner) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-lg rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-2xl font-bold text-lloa-navy">Activa el modo propietario</Text>
          <Text className="mt-3 leading-6 text-slate-600">
            Activa este perfil para publicar y administrar tus alojamientos en Alcoy.
          </Text>
          {errorMessage ? <Text className="mt-4 text-sm text-red-700">{errorMessage}</Text> : null}
          <Pressable
            accessibilityRole="button"
            className="mt-6 rounded-2xl bg-lloa-teal px-5 py-4"
            disabled={saving}
            onPress={activateOwnerRole}>
            <Text className="text-center font-semibold text-white">
              {saving ? 'Activando…' : 'Activar modo propietario'}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const activeCount = listings.filter(({ status }) => status === 'active').length;
  const draftCount = listings.filter(({ status }) => status === 'draft').length;
  const pausedCount = listings.filter(({ status }) => status === 'paused').length;

  return (
    <ScrollView className="flex-1 bg-lloa-canvas">
      <View className="mx-auto w-full max-w-3xl px-5 pb-12 pt-10">
        <BackButton />
        <Text className="text-3xl font-bold text-lloa-navy">Panel propietario</Text>
        <Text className="mt-2 text-base text-slate-600">Gestiona tus alojamientos en un solo lugar.</Text>

        <View className="mt-6 flex-row flex-wrap gap-3">
          {[
            { label: 'Activos', count: activeCount },
            { label: 'Borradores', count: draftCount },
            { label: 'Pausados', count: pausedCount },
            { label: 'Consultas nuevas', count: inquiryCounts.pendingCount },
          ].map(({ label, count }) => (
            <View className="min-w-[45%] flex-1 rounded-2xl bg-white p-4" key={label}>
              <Text className="text-2xl font-bold text-lloa-navy">{count}</Text>
              <Text className="mt-1 text-xs font-medium text-slate-500">{label}</Text>
            </View>
          ))}
        </View>
        <Link
          href="/(tabs)/messages"
          className="mt-3 self-start rounded-xl border border-slate-200 bg-white px-4 py-3 font-semibold text-lloa-teal">
          Abrir mensajes
        </Link>

        <Link
          href="/owner/publish"
          className="mt-6 rounded-2xl bg-volt px-5 py-4 text-center text-base font-semibold text-midnight">
          + Añadir nuevo alojamiento
        </Link>

        {errorMessage ? <Text className="mt-4 text-sm text-red-700">{errorMessage}</Text> : null}
        {loading ? (
          <ActivityIndicator className="mt-10" color="#0D9488" />
        ) : listings.length ? (
          <View className="mt-6 gap-4">
            {listings.map((listing) => (
              <View className="overflow-hidden rounded-3xl border border-slate-100 bg-white" key={listing.id}>
                {listing.images[0] ? (
                  <Image
                    className="h-48 w-full bg-slate-100"
                    resizeMode="cover"
                    source={{ uri: listing.images[0].publicUrl }}
                  />
                ) : (
                  <View className="h-36 items-center justify-center bg-slate-100">
                    <Text className="text-slate-500">Aún no hay fotografías</Text>
                  </View>
                )}
                <View className="p-5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-lg font-bold text-lloa-navy">{listing.title}</Text>
                      <Text className="mt-1 text-slate-500">
                        {listing.zone}, {listing.city}
                      </Text>
                    </View>
                    <Text className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                      {statusLabels[listing.status]}
                    </Text>
                  </View>
                  <Text className="mt-4 text-xl font-bold text-lloa-navy">
                    {listing.price_monthly.toLocaleString('es-ES')} € <Text className="text-sm font-normal text-slate-500">/ mes</Text>
                  </Text>
                  <Link
                    href="/(tabs)/messages"
                    className="mt-2 self-start text-sm font-medium text-lloa-teal">
                    {inquiryCounts.countsByListing[listing.id] ?? 0} consultas · Ver mensajes
                  </Link>

                  {removeId === listing.id ? (
                    <View className="mt-4 rounded-2xl bg-red-50 p-4">
                      <Text className="text-sm text-red-800">¿Quieres retirar este alojamiento?</Text>
                      <View className="mt-3 flex-row gap-3">
                        <Pressable
                          accessibilityRole="button"
                          className="rounded-xl bg-red-700 px-4 py-3"
                          disabled={saving}
                          onPress={() => void changeStatus(listing, 'removed')}>
                          <Text className="font-semibold text-white">Confirmar retirada</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          className="rounded-xl border border-red-200 px-4 py-3"
                          onPress={() => setRemoveId(null)}>
                          <Text className="font-medium text-red-800">Cancelar</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <View className="mt-5 flex-row flex-wrap gap-2">
                      <Link
                        href={{ pathname: '/owner/publish', params: { id: listing.id } }}
                        className="rounded-xl border border-slate-200 px-4 py-3 font-semibold text-lloa-navy">
                        Editar
                      </Link>
                      {listing.status === 'active' || listing.status === 'paused' ? (
                        <Pressable
                          accessibilityRole="button"
                          className="rounded-xl bg-slate-100 px-4 py-3"
                          disabled={saving}
                          onPress={() =>
                            void changeStatus(listing, listing.status === 'active' ? 'paused' : 'active')
                          }>
                          <Text className="font-semibold text-lloa-navy">
                            {listing.status === 'active' ? 'Pausar' : 'Activar'}
                          </Text>
                        </Pressable>
                      ) : null}
                      {listing.status === 'draft' ? (
                        <Link
                          href={{ pathname: '/owner/publish', params: { id: listing.id } }}
                          className="rounded-xl bg-teal-50 px-4 py-3 font-semibold text-teal-800">
                          Completar publicación
                        </Link>
                      ) : null}
                      <Pressable
                        accessibilityRole="button"
                        className="rounded-xl px-4 py-3"
                        onPress={() => setRemoveId(listing.id)}>
                        <Text className="font-semibold text-red-700">Retirar</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              </View>
            ))}
          </View>
        ) : (
          <View className="mt-8 items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-10">
            <Text className="text-xl font-semibold text-lloa-navy">Aún no has publicado alojamientos</Text>
            <Text className="mt-2 text-center leading-6 text-slate-600">
              Crea tu primer anuncio para que estudiantes puedan encontrarlo.
            </Text>
            <Link
              href="/owner/publish"
              className="mt-5 rounded-2xl bg-lloa-teal px-5 py-4 font-semibold text-white">
              Publicar mi primer alojamiento
            </Link>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
