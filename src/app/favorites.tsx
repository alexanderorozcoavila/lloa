import { Link } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

import { ListingCard } from '@/components/ListingCard';
import { useAuth } from '@/features/auth/AuthProvider';
import { getUserFavorites, type ListingWithMedia } from '@/features/listings/service';
import { BackButton } from '@/components/BackButton';
import { getUserFacingError } from '@/lib/errors';

export default function FavoritesScreen() {
  const { user } = useAuth();
  const [listings, setListings] = useState<ListingWithMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadFavorites = useCallback(async () => {
    if (!user) {
      setListings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      setListings(await getUserFavorites(user.id));
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudieron cargar tus favoritos.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadFavorites();
      }
    });

    return () => {
      active = false;
    };
  }, [loadFavorites]);

  if (!user) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-xl rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-2xl font-bold text-lloa-navy">Mis favoritos</Text>
          <Text className="mt-2 leading-6 text-slate-600">
            Inicia sesión para guardar alojamientos y encontrarlos aquí cuando quieras.
          </Text>
          <Link
            href="/(auth)/login"
            className="mt-5 rounded-2xl bg-lloa-teal px-5 py-4 text-center font-semibold text-white">
            Iniciar sesión
          </Link>
        </View>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-lloa-canvas">
      <View className="mx-auto w-full max-w-3xl px-5 pb-12 pt-10">
        <BackButton />
        <Text className="text-3xl font-bold text-lloa-navy">Mis favoritos</Text>
        <Text className="mt-2 text-slate-600">Tus alojamientos guardados para consultar más tarde.</Text>
        {loading ? <ActivityIndicator className="mt-8" color="#0D9488" /> : null}
        {errorMessage ? (
          <View className="mt-5 rounded-2xl bg-white p-5">
            <Text className="text-red-700">{errorMessage}</Text>
            <Pressable accessibilityRole="button" className="mt-3 self-start" onPress={() => void loadFavorites()}>
              <Text className="font-semibold text-lloa-teal">Reintentar</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !errorMessage && !listings.length ? (
          <View className="mt-6 rounded-3xl bg-white p-6">
            <Text className="text-lg font-semibold text-lloa-navy">Aún no tienes favoritos</Text>
            <Text className="mt-2 leading-6 text-slate-600">
              Explora los alojamientos y toca el corazón para guardar los que te interesen.
            </Text>
            <Link
              href="/(tabs)/search"
              className="mt-5 rounded-2xl bg-lloa-teal px-5 py-4 text-center font-semibold text-white">
              Explorar alojamientos
            </Link>
          </View>
        ) : (
          <View className="mt-5 gap-4">
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                isFavorite
                listing={listing}
                onFavoriteChange={(listingId, isFavorite) => {
                  if (!isFavorite) {
                    setListings((current) => current.filter(({ id }) => id !== listingId));
                  }
                }}
              />
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
