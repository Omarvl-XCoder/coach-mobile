import { theme } from "@/constants/coachTheme";
import { supabase } from "@/lib/supabase";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

interface WeightRow {
  id: string;
  fecha: string;
  peso_kg: number;
}

export default function CheckinScreen() {
  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
  }).format(new Date());

  const [peso, setPeso] = useState("");
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<WeightRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("daily_weights")
      .select("id, fecha, peso_kg")
      .eq("user_id", user.id)
      .order("fecha", { ascending: false })
      .limit(14);
    setHistory((data ?? []) as WeightRow[]);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  async function saveWeight() {
    const val = Number(peso.replace(",", "."));
    if (Number.isNaN(val) || val < 30 || val > 250) {
      Alert.alert("Peso inválido", "Ingresa tu peso en kg (ej. 74.5).");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    setSaving(true);
    const { error } = await supabase
      .from("daily_weights")
      .upsert(
        { user_id: user.id, fecha: todayIso, peso_kg: val },
        { onConflict: "user_id,fecha" }
      );
    setSaving(false);

    if (error) {
      Alert.alert("Error", "No se pudo guardar el peso.");
      return;
    }

    setPeso("");
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await load();
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>PESO DE HOY · {todayIso}</Text>
        <Text style={styles.title}>Registro diario</Text>
        <TextInput
          value={peso}
          onChangeText={setPeso}
          placeholder="Ej. 74.2"
          placeholderTextColor={theme.colors.inkTertiary}
          keyboardType="decimal-pad"
          style={styles.input}
        />
        <Pressable
          onPress={saveWeight}
          disabled={saving}
          style={({ pressed }) => [
            styles.btn,
            pressed && { transform: [{ scale: 0.97 }] },
          ]}
        >
          <Text style={styles.btnText}>
            {saving ? "Guardando..." : "Guardar peso (kg)"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Últimos 14 registros</Text>
        {loading ? (
          <ActivityIndicator color={theme.colors.ink} />
        ) : history.length === 0 ? (
          <Text style={styles.muted}>Aún no tienes pesos diarios registrados.</Text>
        ) : (
          history.map((w) => (
            <View key={w.id} style={styles.row}>
              <Text style={styles.date}>{w.fecha}</Text>
              <Text style={styles.weight}>{Number(w.peso_kg).toFixed(1)} kg</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  card: { backgroundColor: theme.colors.surface1, borderRadius: theme.radius.lg, padding: 18, gap: 12 },
  eyebrow: { color: theme.colors.inkSecondary, fontSize: 11, fontWeight: "600", letterSpacing: 0.8 },
  title: { color: theme.colors.ink, fontSize: 22, fontWeight: "700" },
  input: {
    backgroundColor: theme.colors.surface2,
    color: theme.colors.ink,
    borderRadius: theme.radius.md,
    height: 48,
    paddingHorizontal: 14,
    fontSize: 18,
    fontVariant: ["tabular-nums"],
  },
  btn: {
    backgroundColor: theme.colors.ctaBg,
    borderRadius: theme.radius.pill,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: { color: theme.colors.ctaInk, fontSize: 15, fontWeight: "700" },
  sectionTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: "700" },
  muted: { color: theme.colors.inkSecondary, fontSize: 13 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.radius.md,
    padding: 12,
  },
  date: { color: theme.colors.inkSecondary, fontSize: 14 },
  weight: { color: theme.colors.ink, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
});