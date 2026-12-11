import { Link } from 'expo-router';
import type { Href } from 'expo-router';
import { Text, View } from 'react-native';

export function LegalFooter() {
  return (
    <View className="mt-10 flex-row flex-wrap justify-center gap-x-4 gap-y-2 border-t border-slate-200 py-5">
      <Link href={'/legal/terms' as Href}>
        <Text className="text-sm font-medium text-midnight">Términos</Text>
      </Link>
      <Link href={'/legal/privacy' as Href}>
        <Text className="text-sm font-medium text-midnight">Privacidad</Text>
      </Link>
      <Link href={'/legal/cookies' as Href}>
        <Text className="text-sm font-medium text-midnight">Cookies</Text>
      </Link>
    </View>
  );
}
