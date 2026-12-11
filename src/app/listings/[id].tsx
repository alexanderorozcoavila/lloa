import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { z } from 'zod';

import { useAuth } from '@/features/auth/AuthProvider';
import { createInquiryAndFirstMessage } from '@/features/messaging/service';
import ReportModal from '@/components/ReportModal';
import { BackButton } from '@/components/BackButton';
import { getUserFacingError } from '@/lib/errors';
import {
  getPublicListingDetail,
  getUserFavoriteIds,
  toggleFavorite,
  type PublicListingDetail,
} from '@/features/listings/service';
import type { Json } from '@/types/database.types';

const listingIdSchema = z.string().uuid();

const typeLabels = {
  room: 'Habitación',
  studio: 'Estudio',
  apartment: 'Piso',
} as const;

const featureLabels = [
  { key: 'wifi', label: 'Wi-Fi' },
  { key: 'equipped_kitchen', label: 'Cocina equipada' },
  { key: 'washing_machine', label: 'Lavadora' },
  { key: 'elevator', label: 'Ascensor' },
  { key: 'heating', label: 'Calefacción' },
  { key: 'desk', label: 'Escritorio' },
] as const;

function isFeatureEnabled(features: Json, feature: string) {
  return Boolean(
    features && typeof features === 'object' && !Array.isArray(features) && features[feature] === true,
  );
}

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const listingId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { user } = useAuth();
  const [listing, setListing] = useState<PublicListingDetail | null>(null);
  const [selectedImage, setSelectedImage] = useState(0);
  const [favorite, setFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionModal, setActionModal] = useState<'message' | 'visit' | null>(null);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [messageDraft, setMessageDraft] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitTime, setVisitTime] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const validListingId = listingIdSchema.safeParse(listingId).success;

  const loadListing = useCallback(async () => {
    if (!validListingId || !listingId) {
      setErrorMessage('Alojamiento no encontrado');
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await getPublicListingDetail(listingId);
      setListing(result);
      setSelectedImage(0);
      if (!result) {
        setErrorMessage('Alojamiento no encontrado');
      }
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo cargar el alojamiento.'));
    } finally {
      setLoading(false);
    }
  }, [listingId, validListingId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadListing();
      }
    });

    return () => {
      active = false;
    };
  }, [loadListing]);

  useEffect(() => {
    let active = true;
    if (!user || !listingId || !validListingId) {
      queueMicrotask(() => {
        if (active) {
          setFavorite(false);
        }
      });
      return () => {
        active = false;
      };
    }

    void getUserFavoriteIds(user.id)
      .then((ids) => {
        if (active) {
          setFavorite(ids.includes(listingId));
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(getUserFacingError(error, 'No se pudo consultar el estado del favorito.'));
        }
      });

    return () => {
      active = false;
    };
  }, [listingId, user, validListingId]);

  const handleFavorite = async () => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }
    if (!listing) {
      return;
    }

    setSavingFavorite(true);
    setErrorMessage(null);
    try {
      setFavorite(await toggleFavorite(user.id, listing.id));
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo actualizar el favorito.'));
    } finally {
      setSavingFavorite(false);
    }
  };

  const openContactModal = (action: 'message' | 'visit') => {
    if (!user) {
      router.push('/(auth)/login');
      return;
    }

    setMessageDraft('');
    setVisitDate('');
    setVisitTime('');
    setContactError(null);
    setActionModal(action);
  };

  const submitInquiry = async () => {
    if (!user || !listing) {
      router.push('/(auth)/login');
      return;
    }

    setContactError(null);
    let requestedVisitDate: string | undefined;
    if (actionModal === 'visit') {
      const validDateFormat = /^\d{4}-\d{2}-\d{2}$/.test(visitDate);
      const dateAtMidnight = validDateFormat ? new Date(`${visitDate}T00:00:00.000Z`) : null;
      const validDate =
        dateAtMidnight !== null &&
        !Number.isNaN(dateAtMidnight.getTime()) &&
        dateAtMidnight.toISOString().slice(0, 10) === visitDate;
      const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(visitTime);
      if (!validDate || !validTime) {
        setContactError('Introduce una fecha y una hora válidas para la visita.');
        return;
      }
      const dateTime = new Date(`${visitDate}T${visitTime}:00`);
      requestedVisitDate = dateTime.toISOString();
    }

    setSendingInquiry(true);
    try {
      const inquiryId = await createInquiryAndFirstMessage({
        listingId: listing.id,
        ownerId: listing.owner_id,
        message: messageDraft,
        requestedVisitDate,
      });
      setActionModal(null);
      router.push({ pathname: '/messages/[id]', params: { id: inquiryId } });
    } catch (error) {
      setContactError(getUserFacingError(error, 'No se pudo enviar la consulta.'));
    } finally {
      setSendingInquiry(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-lloa-canvas">
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (!listing) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-xl rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-xl font-semibold text-lloa-navy">
            {errorMessage || 'Alojamiento no encontrado'}
          </Text>
          <Link
            href="/(tabs)/search"
            className="mt-5 self-start rounded-xl bg-volt px-5 py-3 font-semibold text-midnight">
            Volver a la búsqueda
          </Link>
        </View>
      </View>
    );
  }

  const image = listing.images[selectedImage];
  const memberYears = Math.max(
    0,
    new Date().getFullYear() - new Date(listing.advertiser.member_since).getFullYear(),
  );

  return (
    <ScrollView className="flex-1 bg-lloa-canvas">
      <View className="mx-auto w-full max-w-3xl px-5 pb-12 pt-8">
        <BackButton />
        <View className="overflow-hidden rounded-3xl bg-white">
          {image ? (
            <Image
              accessibilityLabel={`Fotografía ${selectedImage + 1} de ${listing.title}`}
              className="h-72 w-full bg-slate-100"
              resizeMode="cover"
              source={{ uri: image.publicUrl }}
            />
          ) : (
            <View className="h-56 items-center justify-center bg-slate-100">
              <Text className="text-slate-500">Aún no hay fotografías</Text>
            </View>
          )}
          {listing.images.length > 1 ? (
            <ScrollView className="px-4 py-3" horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {listing.images.map((item, index) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver fotografía ${index + 1}`}
                    className={`overflow-hidden rounded-xl border-2 ${
                      selectedImage === index ? 'border-lloa-teal' : 'border-transparent'
                    }`}
                    onPress={() => setSelectedImage(index)}>
                    <Image
                      className="h-16 w-20 bg-slate-100"
                      resizeMode="cover"
                      source={{ uri: item.publicUrl }}
                    />
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          ) : null}
        </View>

        <View className="mt-5 flex-row items-start justify-between gap-4">
          <View className="flex-1">
            <Text className="text-3xl font-bold text-lloa-navy">{listing.title}</Text>
            <Text className="mt-2 text-base text-slate-600">
              {typeLabels[listing.property_type]} · {listing.zone || listing.city}, {listing.city}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={favorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3"
            disabled={savingFavorite}
            onPress={() => void handleFavorite()}>
            <Text className={`font-semibold ${favorite ? 'text-rose-600' : 'text-lloa-navy'}`}>
              {savingFavorite ? '…' : favorite ? '♥ Guardado' : '♡ Favorito'}
            </Text>
          </Pressable>
        </View>

        <View className="mt-5 rounded-3xl bg-white p-5">
          <Text className="text-3xl font-bold text-lloa-teal">{listing.price_monthly} €/mes</Text>
          <Text className="mt-2 text-slate-700">
            Gastos {listing.expenses_included ? 'incluidos' : 'aparte'}
            {listing.expenses_detail ? ` · ${listing.expenses_detail}` : ''}
          </Text>
          {listing.deposit_amount > 0 ? (
            <Text className="mt-2 text-slate-700">Fianza: {listing.deposit_amount} €</Text>
          ) : null}
          <View className="mt-4 flex-row flex-wrap gap-2">
            <Text className="rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-700">
              {listing.available_from ? `Disponible desde ${listing.available_from}` : 'Disponibilidad a consultar'}
            </Text>
            <Text className="rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-700">
              Estancia mínima: {listing.min_stay_months} meses
            </Text>
            <Text className="rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-700">
              Capacidad: {listing.capacity}
            </Text>
            <Text className="rounded-full bg-slate-100 px-3 py-2 text-sm text-slate-700">
              {listing.is_furnished ? 'Amueblado' : 'Sin amueblar'}
            </Text>
          </View>
        </View>

        <View className="mt-4 rounded-3xl bg-white p-5">
          <Text className="text-lg font-semibold text-lloa-navy">Ubicación aproximada</Text>
          <Text className="mt-2 text-slate-600">
            Ubicación aproximada · {listing.zone || 'Alcoy'}, {listing.city}
          </Text>
        </View>
        <View className="mt-4 rounded-3xl bg-white p-5">
          <Text className="text-lg font-semibold text-lloa-navy">Descripción</Text>
          <Text className="mt-2 leading-6 text-slate-700">
            {listing.description || 'El anunciante aún no ha añadido una descripción.'}
          </Text>
          <View className="mt-4 flex-row flex-wrap gap-2">
            {featureLabels
              .filter(({ key }) => isFeatureEnabled(listing.features, key))
              .map(({ key, label }) => (
                <Text key={key} className="rounded-full bg-teal-50 px-3 py-2 text-sm text-teal-800">
                  {label}
                </Text>
              ))}
          </View>
        </View>
        <View className="mt-4 rounded-3xl bg-white p-5">
          <Text className="text-lg font-semibold text-lloa-navy">Anunciante</Text>
          <Text className="mt-2 text-slate-700">{listing.advertiser.display_name}</Text>
          <Text className="mt-1 text-slate-500">
            {memberYears === 0 ? 'Miembro desde hace menos de un año' : `Miembro desde hace ${memberYears} años`}
          </Text>
          <Text className="mt-1 text-slate-500">
            {listing.advertiser.active_listings_count} anuncios activos
          </Text>
        </View>
        <View className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <Text className="font-semibold text-amber-900">Consejo de seguridad</Text>
          <Text className="mt-1 leading-6 text-amber-900">
            No realices pagos ni envíes documentación sensible sin verificar antes el alojamiento.
          </Text>
        </View>
        {errorMessage ? <Text className="mt-3 text-red-700">{errorMessage}</Text> : null}
        {user?.id === listing.owner_id ? (
          <View className="mt-5 rounded-2xl bg-slate-100 p-4">
            <Text className="text-center text-slate-700">Este es tu anuncio.</Text>
            <Link
              href={{ pathname: '/owner/publish', params: { id: listing.id } }}
              className="mt-2 text-center font-semibold text-lloa-teal">
              Editar alojamiento
            </Link>
          </View>
        ) : (
          <View className="mt-5 flex-row gap-3">
            <Pressable
              accessibilityRole="button"
              className="flex-1 rounded-2xl bg-lloa-teal px-3 py-4"
              onPress={() => openContactModal('message')}>
              <Text className="text-center font-semibold text-white">Enviar mensaje</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              className="flex-1 rounded-2xl bg-lloa-navy px-3 py-4"
              onPress={() => openContactModal('visit')}>
              <Text className="text-center font-semibold text-white">Solicitar visita</Text>
            </Pressable>
          </View>
        )}
        {user?.id !== listing.owner_id ? (
          <Pressable
            accessibilityRole="button"
            className="mt-4 self-center px-4 py-2"
            onPress={() => {
              if (!user) {
                router.push('/(auth)/login');
              } else {
                setReportModalVisible(true);
              }
            }}>
            <Text className="text-sm font-medium text-slate-500">Reportar anuncio</Text>
          </Pressable>
        ) : null}
      </View>
      <Modal
        animationType="fade"
        onRequestClose={() => setActionModal(null)}
        transparent
        visible={actionModal !== null}>
        <View className="flex-1 justify-center bg-black/40 px-6">
          <View className="mx-auto w-full max-w-md rounded-3xl bg-white p-6">
            <Text className="text-xl font-bold text-lloa-navy">
              {actionModal === 'visit' ? 'Solicitar visita' : 'Enviar mensaje'}
            </Text>
            <Text className="mt-3 leading-6 text-slate-600">
              Escribe al anunciante para resolver dudas y coordinar los siguientes pasos.
            </Text>
            {actionModal === 'message' || actionModal === 'visit' ? (
              <>
                {actionModal === 'visit' ? (
                  <View className="mt-4 flex-row gap-3">
                    <TextInput
                      accessibilityLabel="Fecha propuesta"
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-3 text-slate-900"
                      onChangeText={setVisitDate}
                      placeholder="AAAA-MM-DD"
                      value={visitDate}
                    />
                    <TextInput
                      accessibilityLabel="Hora propuesta"
                      className="w-28 rounded-xl border border-slate-200 px-3 py-3 text-slate-900"
                      onChangeText={setVisitTime}
                      placeholder="HH:MM"
                      value={visitTime}
                    />
                  </View>
                ) : null}
                <TextInput
                  accessibilityLabel="Mensaje para el anunciante"
                  className="mt-4 min-h-28 rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
                  multiline
                  onChangeText={setMessageDraft}
                  placeholder="Escribe tu mensaje (mínimo 5 caracteres)"
                  textAlignVertical="top"
                  value={messageDraft}
                />
                {contactError ? <Text className="mt-2 text-sm text-red-700">{contactError}</Text> : null}
                <Pressable
                  accessibilityRole="button"
                  className="mt-5 rounded-2xl bg-lloa-teal px-5 py-3"
                  disabled={sendingInquiry}
                  onPress={() => void submitInquiry()}>
                  <Text className="text-center font-semibold text-white">
                    {sendingInquiry ? 'Enviando…' : 'Enviar consulta'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  className="mt-2 rounded-2xl border border-slate-200 px-5 py-3"
                  onPress={() => setActionModal(null)}>
                  <Text className="text-center font-medium text-lloa-navy">Cancelar</Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                accessibilityRole="button"
                className="mt-5 rounded-2xl bg-lloa-teal px-5 py-3"
                onPress={() => setActionModal(null)}>
                <Text className="text-center font-semibold text-white">Entendido</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
      <ReportModal
        visible={reportModalVisible}
        targetType="listing"
        targetId={listing.id}
        onClose={() => setReportModalVisible(false)}
      />
    </ScrollView>
  );
}
