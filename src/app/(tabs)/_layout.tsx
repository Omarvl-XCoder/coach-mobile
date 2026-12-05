import { theme } from "@/constants/coachTheme";
import { supabase } from "@/lib/supabase";
import * as Haptics from "expo-haptics";
import { Tabs } from "expo-router";
import {
    CalendarDays,
    ClipboardCheck,
    Dumbbell,
    TrendingUp,
    Utensils,
} from "lucide-react-native";
import { Pressable, Text } from "react-native";

export default function TabsLayout() {
  async function handleSignOut() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await supabase.auth.signOut();
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.canvas },
        headerTintColor: theme.colors.ink,
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: "700", fontSize: 18 },
        headerRight: () => (
          <Pressable
            onPress={handleSignOut}
            style={({ pressed }) => ({
              marginRight: 16,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: theme.colors.surface2,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ color: theme.colors.inkSecondary, fontSize: 12, fontWeight: "600" }}>
              Salir
            </Text>
          </Pressable>
        ),
        tabBarStyle: {
          backgroundColor: "#0c0c0e",
          borderTopColor: theme.colors.hairline,
          borderTopWidth: 1,
        },
        tabBarActiveTintColor: theme.colors.ink,
        tabBarInactiveTintColor: theme.colors.inkTertiary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
      screenListeners={{
        tabPress: () => {
          void Haptics.selectionAsync();
        },
      }}
    >
      <Tabs.Screen
        name="hoy"
        options={{
          title: "Hoy",
          tabBarIcon: ({ color, size }) => <Dumbbell color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="rutina"
        options={{
          title: "Rutina",
          tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: "Menú",
          tabBarIcon: ({ color, size }) => <Utensils color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="checkin"
        options={{
          title: "Check-in",
          tabBarIcon: ({ color, size }) => <ClipboardCheck color={color} size={size - 2} />,
        }}
      />
      <Tabs.Screen
        name="progreso"
        options={{
          title: "Progreso",
          tabBarIcon: ({ color, size }) => <TrendingUp color={color} size={size - 2} />,
        }}
      />
    </Tabs>
  );
}