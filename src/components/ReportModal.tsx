import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { createReport } from '@/features/admin/service';
import { reportReasons, type CreateReportPayload } from '@/features/admin/schemas';
import { useRouter } from 'expo-router';
import { getUserFacingError } from '@/lib/errors';

type ReportModalProps = {
  visible: boolean;
  targetType: CreateReportPayload['targetType'];
  targetId: string;
  onClose: () => void;
};

export default function ReportModal({
  visible,
  targetType,
  targetId,
  onClose,
}: ReportModalProps) {
  const { user } = useAuth();
  const router = useRouter();
  const [reason, setReason] = useState<(typeof reportReasons)[number]>(reportReasons[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const close = () => {
    setReason(reportReasons[0]);
    setDetails('');
    setSubmitted(false);
    setErrorMessage(null);
    onClose();
  };

  const submit = async () => {
    if (!user) {
      close();
      router.push('/(auth)/login');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      await createReport({ targetType, targetId, reason, details });
      setSubmitted(true);
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo enviar el reporte.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal animationType="fade" onRequestClose={close} transparent visible={visible}>
      <View className="flex-1 justify-center bg-black/40 px-4 py-8">
        <ScrollView
          className="mx-auto max-h-full w-full max-w-lg rounded-3xl bg-white"
          contentContainerClassName="p-6"
          keyboardShouldPersistTaps="handled">
          {submitted ? (
            <>
              <Text className="text-xl font-bold text-lloa-navy">Reporte recibido</Text>
              <Text className="mt-3 leading-6 text-slate-600">
                Gracias por ayudarnos a mantener LSJ Campus Living segura. El equipo de moderación revisará la
                información.
              </Text>
              <Pressable
                accessibilityRole="button"
                className="mt-6 rounded-2xl bg-lloa-teal px-5 py-3"
                onPress={close}>
                <Text className="text-center font-semibold text-white">Cerrar</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text className="text-xl font-bold text-lloa-navy">Enviar reporte</Text>
              <Text className="mt-2 leading-6 text-slate-600">
                Selecciona el motivo que mejor describa el problema.
              </Text>
              <View className="mt-4 gap-2">
                {reportReasons.map((item) => (
                  <Pressable
                    key={item}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: reason === item }}
                    className={`rounded-xl border px-4 py-3 ${
                      reason === item
                        ? 'border-lloa-teal bg-teal-50'
                        : 'border-slate-200 bg-white'
                    }`}
                    onPress={() => setReason(item)}>
                    <Text className="font-medium text-lloa-navy">{item}</Text>
                  </Pressable>
                ))}
              </View>
              <Text className="mb-2 mt-4 font-medium text-lloa-navy">Detalles (opcional)</Text>
              <TextInput
                accessibilityLabel="Detalles del reporte"
                className="min-h-28 rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
                maxLength={1000}
                multiline
                onChangeText={setDetails}
                placeholder="Añade contexto que ayude a revisar el reporte."
                textAlignVertical="top"
                value={details}
              />
              {errorMessage ? <Text className="mt-3 text-sm text-red-700">{errorMessage}</Text> : null}
              <Pressable
                accessibilityRole="button"
                className="mt-5 min-h-12 items-center justify-center rounded-2xl bg-lloa-teal px-5 py-3"
                disabled={submitting}
                onPress={() => void submit()}>
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="font-semibold text-white">Enviar reporte</Text>
                )}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                className="mt-2 rounded-2xl border border-slate-200 px-5 py-3"
                disabled={submitting}
                onPress={close}>
                <Text className="text-center font-medium text-lloa-navy">Cancelar</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
