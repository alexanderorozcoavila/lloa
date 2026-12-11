import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';

export function BackButton() {
  return (
    <Pressable
      accessibilityRole="button"
      className="mb-4 self-start rounded-xl px-2 py-2"
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}>
      <Text className="font-semibold text-midnight">← Volver</Text>
    </Pressable>
  );
}
