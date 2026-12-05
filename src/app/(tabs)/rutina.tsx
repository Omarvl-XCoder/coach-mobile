import { theme } from "@/constants/coachTheme";
import { supabase } from "@/lib/supabase";
import type { WorkoutPlanJson } from "@/types/coach";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

export default function RutinaScreen() {
  const [plan, setPlan] = useState<WorkoutPlanJson | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase
      .from("workout_plans")
      .select("json_plan")
      .eq("user_id", user.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data?.json_plan) setPlan(data.json_plan as WorkoutPlanJson);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.ink} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={theme.colors.ink}
        />
      }
    >
      {plan ? (
        <>
          <View style={styles.card}>
            <Text style={styles.eyebrow}>DIVISIÓN ACTIVA</Text>
            <Text style={styles.title}>{plan.division}</Text>
          </View>

          {plan.dias.map((day) => (
            <View key={day.dia} style={styles.card}>
              <Text style={styles.dayTitle}>{day.dia}</Text>
              <Text style={styles.subtitle}>{day.enfoque}</Text>

              {day.ejercicios.map((ex) => (
                <View key={ex.ejercicio} style={styles.row}>
                  <Text style={styles.exName}>{ex.ejercicio}</Text>
                  <Text style={styles.exMeta}>
                    {ex.series} × {ex.repeticiones} · Descanso {ex.descanso_seg}s · RIR{" "}
                    {ex.rir_objetivo}
                  </Text>
                  <Text style={styles.alt}>
                    Alt: {ex.alternativa_equipo_ocupado}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </>
      ) : (
        <View style={styles.card}>
          <Text style={styles.title}>Sin rutina activa</Text>
          <Text style={styles.subtitle}>
            Activa tu rutina desde la web para verla aquí sincronizada.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  center: {
    flex: 1,
    backgroundColor: theme.colors.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: theme.colors.surface1,
    borderRadius: theme.radius.lg,
    padding: 18,
    gap: 10,
  },
  eyebrow: { color: theme.colors.inkSecondary, fontSize: 11, fontWeight: "600", letterSpacing: 0.8 },
  title: { color: theme.colors.ink, fontSize: 22, fontWeight: "700", letterSpacing: -0.4 },
  dayTitle: { color: theme.colors.ink, fontSize: 19, fontWeight: "700" },
  subtitle: { color: theme.colors.inkSecondary, fontSize: 13 },
  row: {
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.radius.md,
    padding: 12,
    gap: 3,
  },
  exName: { color: theme.colors.ink, fontSize: 15, fontWeight: "600" },
  exMeta: { color: theme.colors.inkSecondary, fontSize: 12, fontVariant: ["tabular-nums"] },
  alt: { color: theme.colors.inkTertiary, fontSize: 12 },
});