import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { toggleFavorite, type ListingWithMedia } from '@/features/listings/service';
import { getUserFacingError } from '@/lib/errors';

const typeLabels = {
  room: 'Habitación',
  studio: 'Estudio',
  apartment: 'Piso',
} as const;

type ListingCardProps = {
  listing: ListingWithMedia;
  isFavorite?: boolean;
  onFavoriteChange?: (listingId: string, isFavorite: boolean) => void;
};

export function ListingCard({ listing, isFavorite = false, onFavoriteChange }: ListingCardProps) {
  const { user } = useAuth();
  const [favoriteState, setFavoriteState] = useState<boolean | null>(null);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const favorite = favoriteState ?? isFavorite;

  const handleFavorite = async () => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }

    setSavingFavorite(true);
    setFavoriteError(null);
    try {
      const nextState = await toggleFavorite(user.id, listing.id);
      setFavoriteState(nextState);
      onFavoriteChange?.(listing.id, nextState);
    } catch (error) {
      setFavoriteError(getUserFacingError(error, 'No se pudo actualizar el favorito.'));
    } finally {
      setSavingFavorite(false);
    }
  };

  const openListing = () => {
    router.push({ pathname: '/listings/[id]', params: { id: listing.id } });
  };

  return (
    <View className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Ver ${listing.title}`}
        onPress={openListing}>
        {listing.images[0] ? (
          <Image
            accessibilityLabel={`Fotografía de ${listing.title}`}
            className="h-48 w-full bg-slate-100"
            resizeMode="cover"
            source={{ uri: listing.images[0].publicUrl }}
          />
        ) : (
          <View className="h-40 items-center justify-center bg-slate-100">
            <Text className="font-medium text-slate-500">Fotografías próximamente</Text>
          </View>
        )}
        <View className="p-5">
          <View className="flex-row items-start justify-between gap-3">
            <Text className="flex-1 text-xl font-bold text-lloa-navy" numberOfLines={2}>
              {listing.title}
            </Text>
            <Text className="text-xl font-bold text-lloa-teal">{listing.price_monthly} €</Text>
          </View>
          <Text className="mt-1 text-sm text-slate-500">/mes</Text>
          <Text className="mt-3 font-medium text-slate-700">
            {listing.zone || listing.city}, {listing.city}
          </Text>
          <View className="mt-3 flex-row flex-wrap gap-2">
            <Text className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              {typeLabels[listing.property_type]}
            </Text>
            <Text className="rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
              {listing.expenses_included ? 'Gastos incluidos' : 'Gastos aparte'}
            </Text>
          </View>
          <Text className="mt-3 text-sm text-slate-500">
            {listing.available_from
              ? `Disponible: ${listing.available_from}`
              : 'Disponible próximamente'}
          </Text>
        </View>
      </Pressable>
      <View className="border-t border-slate-100 px-5 py-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
          className="self-end rounded-xl px-3 py-2"
          disabled={savingFavorite}
          onPress={handleFavorite}>
          <Text className={`font-semibold ${favorite ? 'text-rose-600' : 'text-slate-600'}`}>
            {savingFavorite ? 'Guardando…' : favorite ? '♥ Guardado' : '♡ Guardar'}
          </Text>
        </Pressable>
        {favoriteError ? <Text className="pb-2 text-sm text-red-700">{favoriteError}</Text> : null}
      </View>
    </View>
  );
}
