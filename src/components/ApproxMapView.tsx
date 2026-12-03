import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { ListingWithMedia } from '@/features/listings/service';

type ApproxMapViewProps = {
  listings: ListingWithMedia[];
  onSelectListing: (listingId: string) => void;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export default function ApproxMapView({ listings, onSelectListing }: ApproxMapViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const positions = useMemo(() => {
    const latitudes = listings.flatMap((listing) =>
      listing.approx_lat === null ? [] : [listing.approx_lat],
    );
    const longitudes = listings.flatMap((listing) =>
      listing.approx_lng === null ? [] : [listing.approx_lng],
    );
    const minLat = Math.min(...latitudes, 38.69);
    const maxLat = Math.max(...latitudes, 38.71);
    const minLng = Math.min(...longitudes, -0.48);
    const maxLng = Math.max(...longitudes, -0.46);
    const latRange = Math.max(maxLat - minLat, 0.001);
    const lngRange = Math.max(maxLng - minLng, 0.001);

    return new Map(
      listings.map((listing) => {
        const x =
          listing.approx_lng === null
            ? 50
            : clamp(((listing.approx_lng - minLng) / lngRange) * 76 + 12, 12, 88);
        const y =
          listing.approx_lat === null
            ? 50
            : clamp(88 - ((listing.approx_lat - minLat) / latRange) * 76, 12, 88);
        return [listing.id, { left: `${x}%`, top: `${y}%` }];
      }),
    );
  }, [listings]);
  const selectedListing = listings.find(({ id }) => id === selectedId);

  return (
    <View className="gap-4">
      <View className="relative h-72 overflow-hidden rounded-3xl border border-teal-100 bg-teal-50">
        <View className="absolute left-1/4 top-0 h-full border-l border-dashed border-teal-200" />
        <View className="absolute left-2/4 top-0 h-full border-l border-dashed border-teal-200" />
        <View className="absolute left-3/4 top-0 h-full border-l border-dashed border-teal-200" />
        <View className="absolute left-0 top-1/4 w-full border-t border-dashed border-teal-200" />
        <View className="absolute left-0 top-2/4 w-full border-t border-dashed border-teal-200" />
        <View className="absolute left-0 top-3/4 w-full border-t border-dashed border-teal-200" />
        <Text className="absolute left-4 top-4 text-xs font-semibold uppercase tracking-wide text-teal-900">
          Alcoy · Ubicaciones aproximadas
        </Text>
        {listings.map((listing) => (
          <Pressable
            key={listing.id}
            accessibilityRole="button"
            accessibilityLabel={`Ver ${listing.title} en ${listing.zone || listing.city}`}
            className={`absolute h-9 min-w-9 items-center justify-center rounded-full border-2 px-2 ${
              selectedId === listing.id
                ? 'border-white bg-lloa-navy'
                : 'border-white bg-lloa-teal'
            }`}
            onPress={() => setSelectedId(listing.id)}
            style={positions.get(listing.id)}>
            <Text className="text-xs font-bold text-white">{listing.price_monthly}€</Text>
          </Pressable>
        ))}
        <Text className="absolute bottom-3 left-3 right-3 text-center text-xs text-teal-900">
          Los marcadores señalan la zona, no la dirección exacta.
        </Text>
      </View>
      {selectedListing ? (
        <Pressable
          accessibilityRole="button"
          className="rounded-2xl border border-slate-200 bg-white p-4"
          onPress={() => onSelectListing(selectedListing.id)}>
          <Text className="font-semibold text-lloa-navy">{selectedListing.title}</Text>
          <Text className="mt-1 text-sm text-slate-600">
            {selectedListing.zone || selectedListing.city} · {selectedListing.price_monthly} €/mes
          </Text>
          <Text className="mt-2 text-sm font-semibold text-lloa-teal">Ver alojamiento</Text>
        </Pressable>
      ) : (
        <Text className="text-center text-sm text-slate-600">
          Selecciona un marcador para ver el alojamiento.
        </Text>
      )}
    </View>
  );
}
