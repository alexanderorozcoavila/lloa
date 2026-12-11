import { Link, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import {
  getUserFavoriteIds,
  searchPublicListings,
  type ListingWithMedia,
} from '@/features/listings/service';
import type { Database } from '@/types/database.types';
import { ListingCard } from '@/components/ListingCard';
import { BrandMark } from '@/components/BrandMark';
import { LegalFooter } from '@/components/LegalFooter';
import { getUserFacingError } from '@/lib/errors';
import { typography } from '@/lib/theme';

type ListingType = Database['public']['Enums']['listing_type'];

const propertyTypes: { value: ListingType; label: string }[] = [
  { value: 'room', label: 'Habitación' },
  { value: 'studio', label: 'Estudio' },
  { value: 'apartment', label: 'Piso' },
];

export default function HomeScreen() {
  const { user } = useAuth();
  const [propertyType, setPropertyType] = useState<ListingType | ''>('');
  const [city, setCity] = useState('Alcoy');
  const [zone, setZone] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [recentListings, setRecentListings] = useState<ListingWithMedia[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [listingError, setListingError] = useState<string | null>(null);

  const loadRecentListings = useCallback(async () => {
    setLoadingListings(true);
    setListingError(null);
    try {
      const [{ listings }, ids] = await Promise.all([
        searchPublicListings({ city: 'Alcoy', sortBy: 'newest' }, 0, 4),
        user ? getUserFavoriteIds(user.id) : Promise.resolve([]),
      ]);
      setRecentListings(listings);
      setFavoriteIds(ids);
    } catch (error) {
      setListingError(getUserFacingError(error, 'No se pudieron cargar los alojamientos recientes.'));
    } finally {
      setLoadingListings(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadRecentListings();
      }
    });

    return () => {
      active = false;
    };
  }, [loadRecentListings]);

  const submitQuickSearch = () => {
    const parsedMaxPrice = Number(maxPrice);
    router.push({
      pathname: '/(tabs)/search',
      params: {
        city: city.trim() || 'Alcoy',
        ...(zone.trim() ? { zone: zone.trim() } : {}),
        ...(propertyType ? { property_type: propertyType } : {}),
        ...(maxPrice.trim() && Number.isFinite(parsedMaxPrice)
          ? { maxPrice: String(parsedMaxPrice) }
          : {}),
      },
    });
  };

  return (
    <ScrollView className="flex-1 bg-lloa-canvas">
      <View className="mx-auto w-full max-w-3xl px-6 pb-12 pt-16">
        <View className="flex-row items-center gap-3">
          <BrandMark />
          <View>
            <Text className="text-lg font-bold text-midnight" style={{ fontFamily: typography.display }}>
              LSJ Campus Living
            </Text>
            <Text className="text-sm text-slate-600">
              Tu familia lejos de casa · Alojamiento verificado cerca de tu campus
            </Text>
          </View>
        </View>
        <Text className="mt-4 text-4xl font-bold leading-tight text-lloa-navy">
          Un lugar para empezar tu etapa en Alcoy.
        </Text>
        <Text className="mt-4 text-lg leading-7 text-slate-600">
          Encuentra alojamiento cerca de lo que importa o publica tu espacio para estudiantes.
        </Text>
        <View className="mt-8 rounded-3xl border border-slate-200 bg-white p-5">
          <Text className="text-lg font-semibold text-lloa-navy">Encuentra tu alojamiento</Text>
          <Text className="mb-2 mt-4 font-medium text-lloa-navy">Tipo de alojamiento</Text>
          <View className="flex-row flex-wrap gap-2">
            {propertyTypes.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityState={{ selected: propertyType === option.value }}
                className={`rounded-full border px-4 py-2 ${
                  propertyType === option.value
                    ? 'border-lloa-teal bg-teal-50'
                    : 'border-slate-200 bg-white'
                }`}
                onPress={() =>
                  setPropertyType((current) => (current === option.value ? '' : option.value))
                }>
                <Text
                  className={`text-sm font-medium ${
                    propertyType === option.value ? 'text-teal-800' : 'text-slate-700'
                  }`}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text className="mb-2 mt-4 font-medium text-lloa-navy">Ciudad</Text>
          <TextInput
            accessibilityLabel="Ciudad"
            className="rounded-2xl border border-slate-200 px-4 py-3 text-slate-900"
            onChangeText={setCity}
            value={city}
          />
          <Text className="mb-2 mt-4 font-medium text-lloa-navy">Zona o barrio (opcional)</Text>
          <TextInput
            accessibilityLabel="Zona o barrio"
            className="rounded-2xl border border-slate-200 px-4 py-3 text-slate-900"
            onChangeText={setZone}
            placeholder="Ej. Centro"
            value={zone}
          />
          <Text className="mb-2 mt-4 font-medium text-lloa-navy">Presupuesto máximo (€/mes)</Text>
          <TextInput
            accessibilityLabel="Presupuesto máximo"
            className="rounded-2xl border border-slate-200 px-4 py-3 text-slate-900"
            keyboardType="numeric"
            onChangeText={setMaxPrice}
            placeholder="Sin límite"
            value={maxPrice}
          />
          <Pressable
            accessibilityRole="button"
            className="mt-5 rounded-2xl bg-volt px-6 py-4"
            onPress={submitQuickSearch}>
            <Text className="text-center text-base font-semibold text-midnight">Buscar alojamiento</Text>
          </Pressable>
        </View>
        <View className="mt-8 flex-row items-center justify-between">
          <Text className="flex-1 text-2xl font-bold text-lloa-navy">
            Alojamientos recientes en Alcoy
          </Text>
          <Link href="/(tabs)/search" className="ml-3 font-semibold text-lloa-teal">
            Ver todos
          </Link>
        </View>
        {loadingListings ? (
          <ActivityIndicator className="mt-8" color="#0D9488" />
        ) : listingError ? (
          <View className="mt-4 rounded-2xl bg-white p-5">
            <Text className="text-slate-700">{listingError}</Text>
            <Pressable accessibilityRole="button" className="mt-3" onPress={() => void loadRecentListings()}>
              <Text className="font-semibold text-lloa-teal">Reintentar</Text>
            </Pressable>
          </View>
        ) : recentListings.length ? (
          <View className="mt-4 gap-4">
            {recentListings.map((listing) => (
              <ListingCard
                key={listing.id}
                isFavorite={favoriteIds.includes(listing.id)}
                listing={listing}
              />
            ))}
          </View>
        ) : (
          <Text className="mt-4 rounded-2xl bg-white p-5 text-slate-600">
            Aún no hay alojamientos publicados. Vuelve pronto para descubrir nuevas opciones.
          </Text>
        )}
        <View className="mt-8 gap-3">
          <Link
            href={user ? '/owner/listings' : '/(auth)/login'}
            className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-center text-base font-semibold text-lloa-navy">
            ¿Tienes un espacio para alquilar? Publicar
          </Link>
          <Link
            href="/(tabs)/community"
            className="rounded-2xl bg-lloa-navy px-6 py-4 text-center text-base font-semibold text-white">
            Comunidad / Programa de padrinos
          </Link>
        </View>
        <LegalFooter />
      </View>
    </ScrollView>
  );
}
