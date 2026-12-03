import { router, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { ListingCard } from '@/components/ListingCard';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  getUserFavoriteIds,
  searchPublicListings,
  type ListingSearchFilters,
  type ListingType,
  type ListingWithMedia,
} from '@/features/listings/service';

const LazyApproxMapView = lazy(() => import('@/components/ApproxMapView'));
const pageSize = 8;

type DraftFilters = {
  city: string;
  zone: string;
  propertyType: ListingType | '';
  maxPrice: string;
  expenses: 'all' | 'included' | 'extra';
  furnished: 'all' | 'yes' | 'no';
  availableFrom: string;
  sortBy: NonNullable<ListingSearchFilters['sortBy']>;
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function isListingType(value: string | undefined): value is ListingType {
  return value === 'room' || value === 'studio' || value === 'apartment';
}

function filtersFromDraft(draft: DraftFilters): ListingSearchFilters {
  const maxPrice = draft.maxPrice.trim() ? Number(draft.maxPrice) : undefined;
  return {
    city: draft.city.trim() || 'Alcoy',
    ...(draft.zone.trim() ? { zone: draft.zone.trim() } : {}),
    ...(draft.propertyType ? { property_type: draft.propertyType } : {}),
    ...(maxPrice !== undefined && Number.isFinite(maxPrice) ? { maxPrice } : {}),
    ...(draft.expenses !== 'all' ? { expensesIncluded: draft.expenses === 'included' } : {}),
    ...(draft.furnished !== 'all' ? { isFurnished: draft.furnished === 'yes' } : {}),
    ...(draft.availableFrom ? { availableFrom: draft.availableFrom } : {}),
    sortBy: draft.sortBy,
  };
}

type ChoiceProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

function Choice({ label, selected, onPress }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      className={`rounded-full border px-3 py-2 ${
        selected ? 'border-lloa-teal bg-teal-50' : 'border-slate-200 bg-white'
      }`}
      onPress={onPress}>
      <Text className={`text-sm font-medium ${selected ? 'text-teal-800' : 'text-slate-700'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function SearchScreen() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{
    city?: string | string[];
    zone?: string | string[];
    property_type?: string | string[];
    maxPrice?: string | string[];
  }>();
  const initialType = firstParam(params.property_type);
  const initialDraft: DraftFilters = {
    city: firstParam(params.city) || 'Alcoy',
    zone: firstParam(params.zone) || '',
    propertyType: isListingType(initialType) ? initialType : '',
    maxPrice: firstParam(params.maxPrice) || '',
    expenses: 'all',
    furnished: 'all',
    availableFrom: '',
    sortBy: 'newest',
  };
  const [draft, setDraft] = useState(initialDraft);
  const [filters, setFilters] = useState<ListingSearchFilters>(() => filtersFromDraft(initialDraft));
  const [showFilters, setShowFilters] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [listings, setListings] = useState<ListingWithMedia[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [resultCount, setResultCount] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadPage = useCallback(
    async (pageToLoad: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setErrorMessage(null);
      }

      try {
        const [result, ids] = await Promise.all([
          searchPublicListings(filters, pageToLoad, pageSize),
          !append && user ? getUserFavoriteIds(user.id) : Promise.resolve(null),
        ]);
        setListings((current) =>
          append ? [...current, ...result.listings] : result.listings,
        );
        if (ids) {
          setFavoriteIds(ids);
        } else if (!append) {
          setFavoriteIds([]);
        }
        setResultCount(result.count);
        setPage(pageToLoad);
      } catch (error) {
        setErrorMessage(
          error instanceof Error ? error.message : 'No se pudieron cargar los alojamientos.',
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [filters, user],
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadPage(0, false);
      }
    });

    return () => {
      active = false;
    };
  }, [loadPage]);

  const applyFilters = () => {
    if (draft.maxPrice.trim() && (!Number.isFinite(Number(draft.maxPrice)) || Number(draft.maxPrice) < 0)) {
      setFilterError('El presupuesto debe ser un importe igual o superior a 0.');
      return;
    }
    setFilterError(null);
    setFilters(filtersFromDraft(draft));
    setShowFilters(false);
  };
  const clearFilters = () => {
    const reset: DraftFilters = {
      city: 'Alcoy',
      zone: '',
      propertyType: '',
      maxPrice: '',
      expenses: 'all',
      furnished: 'all',
      availableFrom: '',
      sortBy: 'newest',
    };
    setDraft(reset);
    setFilterError(null);
    setFilters(filtersFromDraft(reset));
  };
  const updateDraft = <K extends keyof DraftFilters>(key: K, value: DraftFilters[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <ScrollView className="flex-1 bg-lloa-canvas">
      <View className="mx-auto w-full max-w-3xl px-5 pb-12 pt-10">
        <Text className="text-3xl font-bold text-lloa-navy">Buscar alojamiento</Text>
        <Text className="mt-2 text-base leading-6 text-slate-600">
          Explora opciones disponibles en Alcoy y encuentra la que encaja contigo.
        </Text>
        <View className="mt-6 flex-row gap-2">
          <Pressable
            accessibilityRole="button"
            className={`flex-1 rounded-xl px-4 py-3 ${
              !showMap ? 'bg-lloa-navy' : 'border border-slate-200 bg-white'
            }`}
            onPress={() => setShowMap(false)}>
            <Text className={`text-center font-semibold ${!showMap ? 'text-white' : 'text-lloa-navy'}`}>
              Ver en lista
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className={`flex-1 rounded-xl px-4 py-3 ${
              showMap ? 'bg-lloa-navy' : 'border border-slate-200 bg-white'
            }`}
            onPress={() => setShowMap(true)}>
            <Text className={`text-center font-semibold ${showMap ? 'text-white' : 'text-lloa-navy'}`}>
              Ver en mapa
            </Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showFilters }}
          className="mt-4 flex-row items-center justify-between rounded-2xl border border-slate-200 bg-white p-4"
          onPress={() => setShowFilters((current) => !current)}>
          <Text className="font-semibold text-lloa-navy">Filtros de búsqueda</Text>
          <Text className="font-semibold text-lloa-teal">{showFilters ? 'Ocultar' : 'Mostrar'}</Text>
        </Pressable>

        {showFilters ? (
          <View className="mt-3 rounded-3xl border border-slate-200 bg-white p-5">
            <Text className="mb-2 font-medium text-lloa-navy">Ciudad</Text>
            <TextInput
              accessibilityLabel="Ciudad"
              className="rounded-2xl border border-slate-200 px-4 py-3 text-slate-900"
              onChangeText={(value) => updateDraft('city', value)}
              value={draft.city}
            />
            <Text className="mb-2 mt-4 font-medium text-lloa-navy">Zona o barrio</Text>
            <TextInput
              accessibilityLabel="Zona o barrio"
              className="rounded-2xl border border-slate-200 px-4 py-3 text-slate-900"
              onChangeText={(value) => updateDraft('zone', value)}
              placeholder="Ej. Centro"
              value={draft.zone}
            />
            <Text className="mb-2 mt-4 font-medium text-lloa-navy">Tipo de alojamiento</Text>
            <View className="flex-row flex-wrap gap-2">
              {[
                { label: 'Todos', value: '' },
                { label: 'Habitación', value: 'room' },
                { label: 'Estudio', value: 'studio' },
                { label: 'Piso', value: 'apartment' },
              ].map(({ label, value }) => (
                <Choice
                  key={label}
                  label={label}
                  selected={draft.propertyType === value}
                  onPress={() => updateDraft('propertyType', value as ListingType | '')}
                />
              ))}
            </View>
            <Text className="mb-2 mt-4 font-medium text-lloa-navy">Precio máximo (€/mes)</Text>
            <TextInput
              accessibilityLabel="Precio máximo"
              className="rounded-2xl border border-slate-200 px-4 py-3 text-slate-900"
              keyboardType="numeric"
              onChangeText={(value) => updateDraft('maxPrice', value)}
              placeholder="Sin límite"
              value={draft.maxPrice}
            />
            <Text className="mb-2 mt-4 font-medium text-lloa-navy">Gastos</Text>
            <View className="flex-row flex-wrap gap-2">
              {[
                { label: 'Cualquiera', value: 'all' },
                { label: 'Incluidos', value: 'included' },
                { label: 'Aparte', value: 'extra' },
              ].map(({ label, value }) => (
                <Choice
                  key={value}
                  label={label}
                  selected={draft.expenses === value}
                  onPress={() => updateDraft('expenses', value as DraftFilters['expenses'])}
                />
              ))}
            </View>
            <Text className="mb-2 mt-4 font-medium text-lloa-navy">Amueblado</Text>
            <View className="flex-row flex-wrap gap-2">
              {[
                { label: 'Cualquiera', value: 'all' },
                { label: 'Sí', value: 'yes' },
                { label: 'No', value: 'no' },
              ].map(({ label, value }) => (
                <Choice
                  key={value}
                  label={label}
                  selected={draft.furnished === value}
                  onPress={() => updateDraft('furnished', value as DraftFilters['furnished'])}
                />
              ))}
            </View>
            <Text className="mb-2 mt-4 font-medium text-lloa-navy">Disponible desde</Text>
            <TextInput
              accessibilityLabel="Disponible desde"
              className="rounded-2xl border border-slate-200 px-4 py-3 text-slate-900"
              onChangeText={(value) => updateDraft('availableFrom', value)}
              placeholder="AAAA-MM-DD (opcional)"
              value={draft.availableFrom}
            />
            <Text className="mb-2 mt-4 font-medium text-lloa-navy">Ordenar por</Text>
            <View className="flex-row flex-wrap gap-2">
              {[
                { label: 'Más recientes', value: 'newest' },
                { label: 'Menor precio', value: 'price_asc' },
                { label: 'Mayor precio', value: 'price_desc' },
              ].map(({ label, value }) => (
                <Choice
                  key={value}
                  label={label}
                  selected={draft.sortBy === value}
                  onPress={() => updateDraft('sortBy', value as DraftFilters['sortBy'])}
                />
              ))}
            </View>
            {filterError ? <Text className="mt-3 text-sm text-red-700">{filterError}</Text> : null}
            <View className="mt-5 flex-row gap-3">
              <Pressable
                accessibilityRole="button"
                className="flex-1 rounded-2xl bg-lloa-teal px-4 py-3"
                onPress={applyFilters}>
                <Text className="text-center font-semibold text-white">Aplicar filtros</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                className="rounded-2xl border border-slate-200 px-4 py-3"
                onPress={clearFilters}>
                <Text className="font-semibold text-lloa-navy">Limpiar</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <Text className="mb-4 mt-6 text-base font-semibold text-lloa-navy">
          {loading ? 'Buscando alojamientos…' : `${resultCount} alojamientos encontrados`}
        </Text>
        {errorMessage ? (
          <View className="mb-4 rounded-2xl border border-red-100 bg-white p-5">
            <Text className="text-red-800">{errorMessage}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-3 self-start"
              onPress={() => void loadPage(0, false)}>
              <Text className="font-semibold text-lloa-teal">Reintentar</Text>
            </Pressable>
          </View>
        ) : null}
        {loading && !listings.length ? <ActivityIndicator className="mt-5" color="#0D9488" /> : null}
        {!loading && !errorMessage && !listings.length ? (
          <View className="rounded-3xl bg-white p-6">
            <Text className="text-lg font-semibold text-lloa-navy">No hay resultados con estos filtros</Text>
            <Text className="mt-2 leading-6 text-slate-600">
              Prueba a ampliar el presupuesto o limpiar algunos filtros para ver más opciones.
            </Text>
            <Pressable accessibilityRole="button" className="mt-4 self-start" onPress={clearFilters}>
              <Text className="font-semibold text-lloa-teal">Limpiar filtros</Text>
            </Pressable>
          </View>
        ) : null}
        {showMap ? (
          <Suspense
            fallback={<ActivityIndicator className="my-8" color="#0D9488" />}>
            <LazyApproxMapView
              listings={listings}
              onSelectListing={(id) => router.push({ pathname: '/listings/[id]', params: { id } })}
            />
          </Suspense>
        ) : (
          <View className="gap-4">
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                isFavorite={favoriteIds.includes(listing.id)}
                listing={listing}
              />
            ))}
          </View>
        )}
        {listings.length < resultCount && !errorMessage ? (
          <Pressable
            accessibilityRole="button"
            className="mt-6 rounded-2xl border border-lloa-teal bg-white px-5 py-4"
            disabled={loadingMore}
            onPress={() => void loadPage(page + 1, true)}>
            <Text className="text-center font-semibold text-lloa-teal">
              {loadingMore ? 'Cargando…' : 'Cargar más'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}
