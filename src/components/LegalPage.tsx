import { ScrollView, Text, View } from 'react-native';
import { Stack } from 'expo-router';

import { BackButton } from '@/components/BackButton';
import { typography } from '@/lib/theme';

export type LegalSection = {
  heading: string;
  body: string;
};

type LegalPageProps = {
  title: string;
  updatedAt: string;
  sections: LegalSection[];
};

export function LegalPage({ title, updatedAt, sections }: LegalPageProps) {
  return (
    <ScrollView className="flex-1 bg-papel">
      <Stack.Screen options={{ title: `${title} · LSJ` }} />
      <View className="mx-auto w-full max-w-3xl px-5 pb-12 pt-8">
        <BackButton />
        <Text className="text-sm font-bold uppercase tracking-wide text-midnight">
          LSJ Campus Living
        </Text>
        <Text
          className="mt-3 text-3xl font-bold text-midnight"
          style={{ fontFamily: typography.display }}>
          {title}
        </Text>
        <Text className="mt-2 text-sm text-slate-600">Última actualización: {updatedAt}</Text>
        <View className="mt-6 gap-5 rounded-3xl bg-white p-5">
          {sections.map((section) => (
            <View key={section.heading}>
              <Text
                className="text-lg font-bold text-midnight"
                style={{ fontFamily: typography.display }}>
                {section.heading}
              </Text>
              <Text className="mt-2 leading-6 text-slate-700">{section.body}</Text>
            </View>
          ))}
        </View>
        <Text className="mt-5 text-sm leading-5 text-slate-600">
          Este documento es un borrador informativo y no sustituye la revisión de asesoría legal.
        </Text>
      </View>
    </ScrollView>
  );
}
