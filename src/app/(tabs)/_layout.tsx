import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function TabBarIcon({
  activeName,
  color,
  focused,
  inactiveName,
}: {
  activeName: IoniconName;
  color: ColorValue | null;
  focused: boolean;
  inactiveName: IoniconName;
}) {
  const iconColor = typeof color === 'number' ? '#64748B' : color ?? '#64748B';
  return <Ionicons color={iconColor} name={focused ? activeName : inactiveName} size={24} />;
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#101428',
        tabBarInactiveTintColor: '#64748B',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2E8F0',
          height: 64 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 6),
          paddingTop: 6,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'LSJ Campus Living · Alojamiento cerca de tu campus',
          tabBarLabel: 'Inicio',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon activeName="home" color={color} focused={focused} inactiveName="home-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Buscar alojamiento · LSJ',
          tabBarLabel: 'Buscar',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon activeName="search" color={color} focused={focused} inactiveName="search-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="community"
        options={{
          title: 'Comunidad · LSJ',
          tabBarLabel: 'Comunidad',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon activeName="people" color={color} focused={focused} inactiveName="people-outline" />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Mensajes · LSJ',
          tabBarLabel: 'Mensajes',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon
              activeName="chatbubbles"
              color={color}
              focused={focused}
              inactiveName="chatbubbles-outline"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Mi cuenta · LSJ',
          tabBarLabel: 'Mi cuenta',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIcon activeName="person" color={color} focused={focused} inactiveName="person-outline" />
          ),
        }}
      />
    </Tabs>
  );
}
