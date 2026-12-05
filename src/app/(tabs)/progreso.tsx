import { theme } from "@/constants/coachTheme";
import { supabase } from "@/lib/supabase";
import type { WorkoutSessionRow } from "@/types/coach";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

interface PrRow {
  ejercicio: string;
  maxPeso: number;
  unidad: string;
  fecha: string;
}

function formatMins(sec: number) {
  return `${Math.max(1, Math.round(sec / 60))} min`;
}

export default function ProgresoScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sessions, setSessions] = useState<WorkoutSessionRow[]>([]);
  const [prs, setPrs] = useState<PrRow[]>([]);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [sessRes, logsRes] = await Promise.all([
      supabase
        .from("workout_sessions")
        .select("id, fecha, dia, duracion_seg, series_totales, ejercicios_completados")
        .eq("user_id", user.id)
        .order("fecha", { ascending: false })
        .limit(15),
      supabase
        .from("workout_logs")
        .select("ejercicio, peso_kg, unidad_carga, fecha")
        .eq("user_id", user.id)
        .limit(500),
    ]);

    setSessions((sessRes.data ?? []) as WorkoutSessionRow[]);

    const map = new Map<string, PrRow>();
    for (const l of logsRes.data ?? []) {
      const val = Number(l.peso_kg);
      const prev = map.get(l.ejercicio);
      if (!prev || val > prev.maxPeso) {
        map.set(l.ejercicio, {
          ejercicio: l.ejercicio,
          maxPeso: val,
          unidad: l.unidad_carga || "kg",
          fecha: l.fecha,
        });
      }
    }
    setPrs(Array.from(map.values()).sort((a, b) => b.maxPeso - a.maxPeso).slice(0, 12));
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
      <View style={styles.card}>
        <Text style={styles.eyebrow}>RÉCORDS PERSONALES</Text>
        {prs.length === 0 ? (
          <Text style={styles.muted}>Registra series en Hoy para ver tus PRs.</Text>
        ) : (
          prs.map((pr) => (
            <View key={pr.ejercicio} style={styles.row}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.name}>{pr.ejercicio}</Text>
                <Text style={styles.sub}>{pr.fecha}</Text>
              </View>
              <Text style={styles.prVal}>
                {pr.maxPeso} {pr.unidad}
              </Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.eyebrow}>SESIONES RECIENTES</Text>
        {sessions.length === 0 ? (
          <Text style={styles.muted}>Aún no tienes sesiones finalizadas.</Text>
        ) : (
          sessions.map((s) => (
            <View key={s.id} style={styles.row}>
              <View>
                <Text style={styles.name}>{s.dia}</Text>
                <Text style={styles.sub}>{s.fecha}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.prVal}>{formatMins(s.duracion_seg)}</Text>
                <Text style={styles.sub}>{s.series_totales} series</Text>
              </View>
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
  center: { flex: 1, backgroundColor: theme.colors.canvas, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: theme.colors.surface1, borderRadius: theme.radius.lg, padding: 18, gap: 10 },
  eyebrow: { color: theme.colors.inkSecondary, fontSize: 11, fontWeight: "600", letterSpacing: 0.8 },
  muted: { color: theme.colors.inkSecondary, fontSize: 13 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.radius.md,
    padding: 12,
  },
  name: { color: theme.colors.ink, fontSize: 14, fontWeight: "600" },
  sub: { color: theme.colors.inkTertiary, fontSize: 12, marginTop: 2 },
  prVal: { color: theme.colors.success, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
});