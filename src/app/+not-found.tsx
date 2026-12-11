import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';

import { BrandMark } from '@/components/BrandMark';
import { typography } from '@/lib/theme';

export default function NotFoundScreen() {
  return (
    <View className="flex-1 items-center justify-center bg-papel px-6">
      <Stack.Screen options={{ title: 'Página no encontrada · LSJ' }} />
      <View className="w-full max-w-lg items-center rounded-3xl bg-white p-8">
        <BrandMark />
        <Text
          className="mt-5 text-4xl font-bold text-midnight"
          style={{ fontFamily: typography.display }}>
          Página no encontrada
        </Text>
        <Text className="mt-3 text-center leading-6 text-slate-600">
          Puede que el enlace haya cambiado o ya no esté disponible.
        </Text>
        <Link
          href="/(tabs)/search"
          className="mt-6 rounded-2xl bg-volt px-6 py-4 text-center font-semibold text-midnight">
          Ir al buscador
        </Link>
        <Link href="/(tabs)" className="mt-4 font-semibold text-midnight">
          Volver a Inicio
        </Link>
        <Text className="mt-6 text-sm text-slate-500">LSJ Campus Living</Text>
      </View>
    </View>
  );
}
