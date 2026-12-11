import { Link } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { getMyInquiries, type InquiryListItem } from '@/features/messaging/service';
import { getUserFacingError } from '@/lib/errors';

type InboxFilter = 'all' | 'received' | 'sent';

const statusLabels = {
  new: 'Nueva',
  replied: 'Respondida',
  visit_requested: 'Visita solicitada',
  closed: 'Cerrada',
} as const;

function formatConversationDate(value: string) {
  return new Date(value).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

export default function MessagesScreen() {
  const { user, roles, loading: authLoading } = useAuth();
  const [conversations, setConversations] = useState<InquiryListItem[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setConversations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      setConversations(await getMyInquiries(user.id));
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudieron cargar tus conversaciones.'));
    } finally {
      setLoading(false);
    }
  }, [user]);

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

  const visibleConversations = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return conversations.filter(({ inquiry, listing, otherParticipant }) => {
      if (filter === 'received' && inquiry.owner_id !== user?.id) {
        return false;
      }
      if (filter === 'sent' && inquiry.sender_id !== user?.id) {
        return false;
      }
      return (
        !normalizedQuery ||
        listing?.title.toLocaleLowerCase().includes(normalizedQuery) ||
        otherParticipant.displayName.toLocaleLowerCase().includes(normalizedQuery)
      );
    });
  }, [conversations, filter, query, user?.id]);

  if (authLoading || loading) {
    return (
      <View className="flex-1 items-center justify-center bg-lloa-canvas">
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (!user) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-xl rounded-3xl bg-white p-6">
          <Text className="text-2xl font-bold text-lloa-navy">Tus mensajes</Text>
          <Text className="mt-3 leading-6 text-slate-600">
            Inicia sesión para consultar tus conversaciones y solicitudes de visita.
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

  return (
    <ScrollView className="flex-1 bg-lloa-canvas" keyboardShouldPersistTaps="handled">
      <View className="mx-auto w-full max-w-3xl px-5 pb-12 pt-8">
        <Text className="text-3xl font-bold text-lloa-navy">Mensajes</Text>
        <Text className="mt-2 text-slate-600">Consultas y solicitudes de visita de tus alojamientos.</Text>
        <TextInput
          accessibilityLabel="Buscar conversaciones"
          className="mt-5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900"
          onChangeText={setQuery}
          placeholder="Buscar por alojamiento o persona"
          value={query}
        />

        {roles.includes('owner') ? (
          <View className="mt-4 flex-row gap-2">
            {([
              ['all', 'Todas'],
              ['received', 'Recibidas'],
              ['sent', 'Enviadas'],
            ] as const).map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                className={`rounded-full px-4 py-2 ${
                  filter === value ? 'bg-lloa-navy' : 'bg-white'
                }`}
                onPress={() => setFilter(value)}>
                <Text className={filter === value ? 'font-semibold text-white' : 'text-slate-700'}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {errorMessage ? (
          <View className="mt-6 rounded-2xl bg-red-50 p-4">
            <Text className="text-red-800">{errorMessage}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-3 self-start rounded-xl bg-red-700 px-4 py-2"
              onPress={() => void refresh()}>
              <Text className="font-semibold text-white">Reintentar</Text>
            </Pressable>
          </View>
        ) : visibleConversations.length ? (
          <View className="mt-5 gap-3">
            {visibleConversations.map(({ inquiry, listing, otherParticipant, lastMessage }) => (
              <Link
                key={inquiry.id}
                href={{ pathname: '/messages/[id]', params: { id: inquiry.id } }}
                className="flex-row items-center gap-3 rounded-2xl bg-white p-4">
                {listing?.imageUrl ? (
                  <Image
                    accessibilityLabel={`Foto de ${listing.title}`}
                    className="h-16 w-16 rounded-xl bg-slate-100"
                    resizeMode="cover"
                    source={{ uri: listing.imageUrl }}
                  />
                ) : (
                  <View className="h-16 w-16 items-center justify-center rounded-xl bg-slate-100">
                    <Text className="text-xs font-semibold text-midnight">LSJ</Text>
                  </View>
                )}
                <View className="min-w-0 flex-1">
                  <View className="flex-row items-start justify-between gap-2">
                    <Text className="flex-1 font-semibold text-lloa-navy" numberOfLines={1}>
                      {listing?.title ?? 'Alojamiento no disponible'}
                    </Text>
                    <Text className="text-xs text-slate-500">
                      {formatConversationDate(inquiry.updated_at)}
                    </Text>
                  </View>
                  <Text className="mt-1 text-sm text-slate-500" numberOfLines={1}>
                    {listing ? `${listing.zone ?? listing.city} · ` : ''}
                    {otherParticipant.displayName}
                  </Text>
                  <Text className="mt-2 text-sm text-slate-600" numberOfLines={1}>
                    {lastMessage?.body ?? 'Inicia la conversación'}
                  </Text>
                  <Text className="mt-1 self-start rounded-full bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800">
                    {statusLabels[inquiry.status]}
                  </Text>
                </View>
              </Link>
            ))}
          </View>
        ) : (
          <View className="mt-8 items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-10">
            <Text className="text-xl font-semibold text-lloa-navy">Aún no tienes conversaciones</Text>
            <Text className="mt-2 text-center leading-6 text-slate-600">
              Cuando consultes un alojamiento o recibas un mensaje, aparecerá aquí.
            </Text>
            <Link
              href="/(tabs)/search"
              className="mt-5 rounded-2xl bg-lloa-teal px-5 py-3 font-semibold text-white">
              Explorar alojamientos
            </Link>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
