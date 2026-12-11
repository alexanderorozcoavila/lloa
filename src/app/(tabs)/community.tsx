import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  sponsorshipInterestSchema,
  type SponsorshipInterestPayload,
} from '@/features/admin/schemas';
import { submitSponsorshipInterest } from '@/features/admin/service';
import { getUserFacingError } from '@/lib/errors';

type InterestRole = SponsorshipInterestPayload['roleType'];
type InterestValues = {
  fullName: string;
  email: string;
  city: string;
  organization: string;
  message: string;
};

const initialValues: InterestValues = {
  fullName: '',
  email: '',
  city: 'Alcoy',
  organization: '',
  message: '',
};

const steps = [
  'Nos cuentas si buscas apoyo o quieres acompañar a estudiantes.',
  'Revisamos el interés y comprobamos que la información esté completa.',
  'El equipo LSJ se pone en contacto para resolver dudas.',
  'Las personas participantes acuerdan los siguientes pasos por su cuenta.',
];

export default function CommunityScreen() {
  const [roleType, setRoleType] = useState<InterestRole>('student');
  const [values, setValues] = useState<InterestValues>(initialValues);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const selectRole = (role: InterestRole) => {
    setRoleType(role);
  };

  const updateValue = (key: keyof InterestValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => ({ ...current, [key]: '' }));
  };

  const submit = async () => {
    setErrorMessage(null);
    setFieldErrors({});

    const validation = sponsorshipInterestSchema.safeParse({
      ...values,
      roleType,
      consentAccepted,
    });
    if (!validation.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of validation.error.issues) {
        const key = issue.path[0];
        if (typeof key === 'string' && !nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await submitSponsorshipInterest(validation.data);
      setSubmitted(true);
    } catch (error) {
      setErrorMessage(getUserFacingError(error, 'No se pudo enviar tu interés. Inténtalo de nuevo.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-lloa-canvas"
      keyboardShouldPersistTaps="handled">
      <View className="mx-auto w-full max-w-3xl px-5 pb-12 pt-8">
        <Text className="text-sm font-semibold uppercase tracking-wide text-lloa-teal">
          Comunidad LSJ · Alcoy
        </Text>
        <Text className="mt-3 text-3xl font-bold text-lloa-navy">
          Un impulso puede cambiar un curso
        </Text>
        <Text className="mt-3 text-base leading-6 text-slate-600">
          Conectamos a estudiantes que buscan orientación o apoyo con personas y organizaciones que
          quieren acompañarles durante su etapa en Alcoy.
        </Text>

        <View className="mt-6 rounded-3xl bg-white p-5">
          <Text className="text-xl font-bold text-lloa-navy">¿Cómo funciona?</Text>
          <View className="mt-4 gap-4">
            {steps.map((step, index) => (
              <View key={step} className="flex-row gap-3">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-teal-50">
                  <Text className="font-bold text-lloa-teal">{index + 1}</Text>
                </View>
                <Text className="flex-1 pt-1 leading-5 text-slate-700">{step}</Text>
              </View>
            ))}
          </View>
        </View>

        <View className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <Text className="font-semibold text-amber-900">Fase piloto</Text>
          <Text className="mt-1 leading-6 text-amber-900">
            En esta fase no gestionamos pagos dentro de la plataforma ni solicitamos expedientes
            académicos o documentos sensibles.
          </Text>
        </View>

        <View className="mt-6 gap-3">
          <Pressable
            accessibilityRole="button"
            className={`rounded-2xl px-5 py-4 ${
              roleType === 'student' ? 'bg-lloa-teal' : 'border border-lloa-teal bg-white'
            }`}
            onPress={() => selectRole('student')}>
            <Text
              className={`text-center font-semibold ${
                roleType === 'student' ? 'text-white' : 'text-lloa-teal'
              }`}>
              Soy estudiante — Quiero recibir información
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            className={`rounded-2xl px-5 py-4 ${
              roleType === 'sponsor' ? 'bg-lloa-navy' : 'border border-lloa-navy bg-white'
            }`}
            onPress={() => selectRole('sponsor')}>
            <Text
              className={`text-center font-semibold ${
                roleType === 'sponsor' ? 'text-white' : 'text-lloa-navy'
              }`}>
              Quiero ser padrino / patrocinador
            </Text>
          </Pressable>
        </View>

        <View className="mt-8 rounded-3xl bg-white p-5">
          <Text className="text-xl font-bold text-lloa-navy">Formulario de interés</Text>
          <Text className="mt-1 text-slate-600">
            {roleType === 'student' ? 'Interés como estudiante' : 'Interés como padrino / patrocinador'}
          </Text>
          {submitted ? (
            <View className="mt-5 rounded-2xl bg-teal-50 p-4">
              <Text className="font-semibold text-teal-900">¡Gracias por tu interés!</Text>
              <Text className="mt-1 leading-6 text-teal-900">
                Hemos recibido tus datos y el equipo LSJ podrá ponerse en contacto contigo.
              </Text>
              <Pressable
                accessibilityRole="button"
                className="mt-4 self-start rounded-xl bg-lloa-teal px-4 py-3"
                onPress={() => {
                  setSubmitted(false);
                  setValues(initialValues);
                  setConsentAccepted(false);
                }}>
                <Text className="font-semibold text-white">Enviar otro interés</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text className="mb-2 mt-5 font-medium text-lloa-navy">Nombre completo</Text>
              <TextInput
                accessibilityLabel="Nombre completo"
                autoComplete="name"
                className="rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
                onChangeText={(value) => updateValue('fullName', value)}
                value={values.fullName}
              />
              {fieldErrors.fullName ? (
                <Text className="mt-1 text-sm text-red-700">{fieldErrors.fullName}</Text>
              ) : null}

              <Text className="mb-2 mt-4 font-medium text-lloa-navy">Correo electrónico</Text>
              <TextInput
                accessibilityLabel="Correo electrónico"
                autoCapitalize="none"
                autoComplete="email"
                className="rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
                keyboardType="email-address"
                onChangeText={(value) => updateValue('email', value)}
                value={values.email}
              />
              {fieldErrors.email ? (
                <Text className="mt-1 text-sm text-red-700">{fieldErrors.email}</Text>
              ) : null}

              <Text className="mb-2 mt-4 font-medium text-lloa-navy">Ciudad</Text>
              <TextInput
                accessibilityLabel="Ciudad"
                className="rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
                onChangeText={(value) => updateValue('city', value)}
                value={values.city}
              />
              {fieldErrors.city ? (
                <Text className="mt-1 text-sm text-red-700">{fieldErrors.city}</Text>
              ) : null}

              {roleType === 'sponsor' ? (
                <>
                  <Text className="mb-2 mt-4 font-medium text-lloa-navy">
                    Organización (opcional)
                  </Text>
                  <TextInput
                    accessibilityLabel="Organización"
                    className="rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
                    onChangeText={(value) => updateValue('organization', value)}
                    value={values.organization}
                  />
                </>
              ) : null}

              <Text className="mb-2 mt-4 font-medium text-lloa-navy">
                Cuéntanos brevemente (opcional)
              </Text>
              <TextInput
                accessibilityLabel="Mensaje"
                className="min-h-24 rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
                maxLength={1000}
                multiline
                onChangeText={(value) => updateValue('message', value)}
                placeholder="No incluyas información académica o documentos sensibles."
                textAlignVertical="top"
                value={values.message}
              />

              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consentAccepted }}
                className="mt-5 flex-row items-start gap-3"
                onPress={() => {
                  setConsentAccepted((current) => !current);
                  setFieldErrors((current) => ({ ...current, consentAccepted: '' }));
                }}>
                <View
                  className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${
                    consentAccepted ? 'border-lloa-teal bg-lloa-teal' : 'border-slate-400 bg-white'
                  }`}>
                  {consentAccepted ? <Text className="text-xs font-bold text-white">✓</Text> : null}
                </View>
                <Text className="flex-1 leading-5 text-slate-600">
                  Acepto que LSJ Campus Living utilice estos datos para responder a mi interés y contactarme sobre
                  el programa.
                </Text>
              </Pressable>
              {fieldErrors.consentAccepted ? (
                <Text className="mt-1 text-sm text-red-700">{fieldErrors.consentAccepted}</Text>
              ) : null}
              {errorMessage ? <Text className="mt-3 text-sm text-red-700">{errorMessage}</Text> : null}

              <Pressable
                accessibilityRole="button"
                className="mt-5 min-h-12 items-center justify-center rounded-2xl bg-volt px-5 py-3"
                disabled={submitting}
                onPress={() => void submit()}>
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text className="font-semibold text-midnight">Enviar interés</Text>
                )}
              </Pressable>
            </>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
