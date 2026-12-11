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

import ReportModal from '@/components/ReportModal';
import { BackButton } from '@/components/BackButton';
import { useAuth } from '@/features/auth/AuthProvider';
import {
  blockUser,
  getInquiryThread,
  sendInquiryMessage,
  updateInquiryStatus,
  type InquiryThread,
} from '@/features/messaging/service';
import { getUserFacingError } from '@/lib/errors';

const inquiryIdSchema = z.string().uuid();

function formatVisitDate(value: string) {
  return new Date(value).toLocaleString('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatMessageTime(value: string) {
  return new Date(value).toLocaleString('es-ES', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function MessageThreadScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const inquiryId = Array.isArray(id) ? id[0] : id;
  const validInquiryId = inquiryIdSchema.safeParse(inquiryId).success;
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [thread, setThread] = useState<InquiryThread | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [closing, setClosing] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [messageBody, setMessageBody] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reportModalVisible, setReportModalVisible] = useState(false);

  const refresh = useCallback(async () => {
    if (!validInquiryId || !inquiryId) {
      setThread(null);
      setErrorMessage('Conversación no encontrada.');
      setLoading(false);
      return;
    }
    if (!user) {
      setThread(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await getInquiryThread(inquiryId);
      setThread(result);
      if (!result) {
        setErrorMessage('No se encontró esta conversación o no tienes acceso.');
      }
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo cargar la conversación.'));
    } finally {
      setLoading(false);
    }
  }, [inquiryId, user, validInquiryId]);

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

  const submitMessage = async () => {
    if (!thread || !user) {
      return;
    }

    setErrorMessage(null);
    setSending(true);
    try {
      await sendInquiryMessage(thread.inquiry.id, user.id, messageBody);
      setMessageBody('');
      await refresh();
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo enviar el mensaje.'));
    } finally {
      setSending(false);
    }
  };

  const closeInquiry = async () => {
    if (!thread) {
      return;
    }

    setErrorMessage(null);
    setClosing(true);
    try {
      await updateInquiryStatus(thread.inquiry.id, 'closed');
      await refresh();
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo cerrar la consulta.'));
    } finally {
      setClosing(false);
    }
  };

  const confirmUserBlock = async () => {
    if (!thread || !user) {
      return;
    }

    setErrorMessage(null);
    setBlocking(true);
    try {
      await blockUser(user.id, thread.otherParticipant.id);
      setConfirmBlock(false);
      await refresh();
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo bloquear al usuario.'));
    } finally {
      setBlocking(false);
    }
  };

  if (authLoading || loading) {
    return (
      <View className="flex-1 items-center justify-center bg-lloa-canvas">
        <ActivityIndicator color="#0D9488" />
      </View>
    );
  }

  if (!validInquiryId) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-lg rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-xl font-bold text-lloa-navy">Conversación no encontrada.</Text>
          <Link
            href="/(tabs)/search"
            className="mt-5 self-start rounded-xl bg-volt px-5 py-3 font-semibold text-midnight">
            Volver al buscador
          </Link>
        </View>
      </View>
    );
  }

  if (!user) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-lg rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-xl font-bold text-lloa-navy">Inicia sesión para ver esta conversación</Text>
          <Link
            href="/(auth)/login"
            className="mt-5 rounded-2xl bg-lloa-teal px-5 py-4 text-center font-semibold text-white">
            Iniciar sesión
          </Link>
        </View>
      </View>
    );
  }

  if (!thread) {
    return (
      <View className="flex-1 justify-center bg-lloa-canvas px-6">
        <View className="mx-auto w-full max-w-lg rounded-3xl bg-white p-6">
          <BackButton />
          <Text className="text-xl font-bold text-lloa-navy">
            {errorMessage ?? 'No se encontró la conversación.'}
          </Text>
          <Pressable
            accessibilityRole="button"
            className="mt-5 self-start rounded-xl bg-lloa-teal px-4 py-3"
            onPress={() => void refresh()}>
            <Text className="font-semibold text-white">Reintentar</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const isOwner = user.id === thread.inquiry.owner_id;
  const canSend = thread.inquiry.status !== 'closed' && !thread.blocked;

  return (
    <View className="flex-1 bg-lloa-canvas">
      <View className="mx-auto w-full max-w-3xl flex-1 px-4 pb-4 pt-5">
        <BackButton />
        <View className="rounded-2xl bg-white p-4">
          <View className="flex-row items-center gap-3">
            {thread.listing?.imageUrl ? (
              <Image
                accessibilityLabel={`Foto de ${thread.listing.title}`}
                className="h-16 w-16 rounded-xl bg-slate-100"
                resizeMode="cover"
                source={{ uri: thread.listing.imageUrl }}
              />
            ) : null}
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-bold text-lloa-navy" numberOfLines={1}>
                {thread.listing?.title ?? 'Alojamiento no disponible'}
              </Text>
              {thread.listing ? (
                <Text className="mt-1 text-slate-600">
                  {thread.listing.price_monthly.toLocaleString('es-ES')} €/mes
                </Text>
              ) : null}
              <Text className="mt-1 text-sm text-slate-500">
                Conversación con {thread.otherParticipant.displayName}
              </Text>
            </View>
            {thread.listing ? (
              <Link
                href={{ pathname: '/listings/[id]', params: { id: thread.listing.id } }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-lloa-teal">
                Ver anuncio
              </Link>
            ) : null}
          </View>
        </View>

        {thread.inquiry.requested_visit_date ? (
          <View className="mt-3 rounded-2xl border border-teal-200 bg-teal-50 p-4">
            <Text className="font-semibold text-teal-900">Fecha de visita propuesta</Text>
            <Text className="mt-1 text-teal-900">
              {formatVisitDate(thread.inquiry.requested_visit_date)}
            </Text>
          </View>
        ) : null}
        <View className="mt-3 rounded-xl bg-amber-50 px-4 py-3">
          <Text className="text-sm leading-5 text-amber-900">
            No compartas documentos sensibles ni realices pagos sin verificar antes el alojamiento.
          </Text>
        </View>

        <View className="mt-3 flex-row flex-wrap gap-2">
          <Pressable
            accessibilityRole="button"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2"
            onPress={() => void refresh()}>
            <Text className="font-medium text-lloa-navy">Actualizar</Text>
          </Pressable>
          {isOwner && thread.inquiry.status !== 'closed' ? (
            <Pressable
              accessibilityRole="button"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2"
              disabled={closing}
              onPress={() => void closeInquiry()}>
              <Text className="font-medium text-lloa-navy">
                {closing ? 'Cerrando…' : 'Marcar como cerrada'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2"
            disabled={thread.blocked}
            onPress={() => setConfirmBlock(true)}>
            <Text className="font-medium text-red-700">
              {thread.blocked ? 'Usuario bloqueado' : 'Bloquear usuario'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2"
            onPress={() => {
              if (!user) {
                router.push('/(auth)/login');
              } else {
                setReportModalVisible(true);
              }
            }}>
            <Text className="font-medium text-slate-600">Reportar</Text>
          </Pressable>
        </View>
        {thread.blocked ? (
          <Text className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">
            La mensajería está bloqueada entre estas cuentas.
          </Text>
        ) : null}
        {thread.inquiry.status === 'closed' ? (
          <Text className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
            Esta consulta está cerrada.
          </Text>
        ) : null}
        {errorMessage ? <Text className="mt-3 text-sm text-red-700">{errorMessage}</Text> : null}

        <ScrollView
          className="mt-3 flex-1 rounded-2xl bg-white p-4"
          contentContainerClassName="gap-3"
          keyboardShouldPersistTaps="handled">
          {thread.messages.map((message) => {
            const ownMessage = message.sender_id === user.id;
            return (
              <View
                key={message.id}
                className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  ownMessage ? 'self-end bg-lloa-teal' : 'self-start bg-slate-100'
                }`}>
                <Text className={ownMessage ? 'leading-5 text-white' : 'leading-5 text-slate-800'}>
                  {message.body}
                </Text>
                <Text
                  className={`mt-2 text-right text-xs ${
                    ownMessage ? 'text-teal-100' : 'text-slate-500'
                  }`}>
                  {formatMessageTime(message.created_at)}
                </Text>
              </View>
            );
          })}
        </ScrollView>

        <View className="mt-3 flex-row items-end gap-2">
          <TextInput
            accessibilityLabel="Escribe un mensaje"
            className="min-h-12 flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-slate-900"
            editable={canSend && !sending}
            multiline
            onChangeText={setMessageBody}
            placeholder={canSend ? 'Escribe un mensaje…' : 'No puedes enviar mensajes'}
            textAlignVertical="top"
            value={messageBody}
          />
          <Pressable
            accessibilityRole="button"
            className="rounded-2xl bg-lloa-teal px-5 py-4"
            disabled={!canSend || sending}
            onPress={() => void submitMessage()}>
            <Text className="font-semibold text-white">{sending ? '…' : 'Enviar'}</Text>
          </Pressable>
        </View>
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setConfirmBlock(false)}
        transparent
        visible={confirmBlock}>
        <View className="flex-1 justify-center bg-black/40 px-6">
          <View className="mx-auto w-full max-w-md rounded-3xl bg-white p-6">
            <Text className="text-xl font-bold text-lloa-navy">¿Bloquear a esta persona?</Text>
            <Text className="mt-3 leading-6 text-slate-600">
              No podréis enviaros más mensajes en esta conversación.
            </Text>
            <Pressable
              accessibilityRole="button"
              className="mt-5 rounded-2xl bg-red-700 px-5 py-3"
              disabled={blocking}
              onPress={() => void confirmUserBlock()}>
              <Text className="text-center font-semibold text-white">
                {blocking ? 'Bloqueando…' : 'Confirmar bloqueo'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              className="mt-2 rounded-2xl border border-slate-200 px-5 py-3"
              onPress={() => setConfirmBlock(false)}>
              <Text className="text-center font-medium text-lloa-navy">Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <ReportModal
        visible={reportModalVisible}
        targetType="inquiry"
        targetId={thread.inquiry.id}
        onClose={() => setReportModalVisible(false)}
      />
    </View>
  );
}
