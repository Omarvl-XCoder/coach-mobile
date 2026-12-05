import { theme } from "@/constants/coachTheme";
import { supabase } from "@/lib/supabase";
import type {
    LoadUnit,
    NutritionTarget,
    WorkoutLogRow,
    WorkoutPlanJson,
    WorkoutSessionRow,
} from "@/types/coach";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import {
    CheckCircle2,
    Clock,
    Play,
    Plus,
    RefreshCw,
    Square,
} from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

const WEEKDAY_MAP: Record<string, string> = {
  monday: "Lunes",
  tuesday: "Martes",
  wednesday: "Miércoles",
  thursday: "Jueves",
  friday: "Viernes",
  saturday: "Sábado",
  sunday: "Domingo",
};

const UNITS: LoadUnit[] = ["kg", "lb", "placas", "discos"];

function getTodayMexico() {
  const tz = "America/Mexico_City";
  const now = new Date();
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(now);
  const weekdayEn = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "long",
  })
    .format(now)
    .toLowerCase();
  return { iso, dayName: WEEKDAY_MAP[weekdayEn] || "Lunes" };
}

function formatDuration(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

export default function HoyScreen() {
  const { iso: todayIso, dayName: todayName } = useMemo(getTodayMexico, []);
  const timerStorageKey = `coach_session_start_${todayIso}`;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [objetivo, setObjetivo] = useState<string>("Hipertrofia");
  const [target, setTarget] = useState<NutritionTarget | null>(null);
  const [plan, setPlan] = useState<WorkoutPlanJson | null>(null);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [todayLogs, setTodayLogs] = useState<WorkoutLogRow[]>([]);
  const [todaySession, setTodaySession] = useState<WorkoutSessionRow | null>(null);

  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const [savingEx, setSavingEx] = useState<string | null>(null);
  const [showAlt, setShowAlt] = useState<Record<string, boolean>>({});
  const [inputs, setInputs] = useState<
    Record<string, { peso: string; reps: string; unidad: LoadUnit }>
  >({});

  const loadData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [profileRes, targetRes, planRes, logsRes, sessionRes] =
      await Promise.all([
        supabase
          .from("profile")
          .select("objetivo")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("nutrition_targets")
          .select("calorias, proteina_g, carbohidratos_g, grasa_g")
          .eq("user_id", user.id)
          .order("vigente_desde", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("workout_plans")
          .select("json_plan")
          .eq("user_id", user.id)
          .order("version", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("workout_logs")
          .select("id, fecha, ejercicio, serie, peso_kg, unidad_carga, repeticiones, rir")
          .eq("user_id", user.id)
          .eq("fecha", todayIso)
          .order("serie", { ascending: true }),
        supabase
          .from("workout_sessions")
          .select("id, fecha, dia, duracion_seg, series_totales, ejercicios_completados")
          .eq("user_id", user.id)
          .eq("fecha", todayIso)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

    if (profileRes.data?.objetivo) setObjetivo(profileRes.data.objetivo);
    if (targetRes.data) setTarget(targetRes.data as NutritionTarget);
    if (planRes.data?.json_plan) {
      const parsed = planRes.data.json_plan as WorkoutPlanJson;
      setPlan(parsed);
      const idx = parsed.dias.findIndex((d) => d.dia === todayName);
      if (idx >= 0) setSelectedDayIdx(idx);
    }
    setTodayLogs((logsRes.data ?? []) as WorkoutLogRow[]);
    setTodaySession((sessionRes.data as WorkoutSessionRow | null) ?? null);
  }, [todayIso, todayName]);

  useEffect(() => {
    loadData().finally(() => setLoading(false));
    AsyncStorage.getItem(timerStorageKey).then((val) => {
      if (val) {
        const ms = Number(val);
        if (!Number.isNaN(ms) && ms > 0) {
          setStartedAtMs(ms);
          setElapsedSec(Math.max(0, Math.floor((Date.now() - ms) / 1000)));
        }
      }
    });
  }, [loadData, timerStorageKey]);

  useEffect(() => {
    if (!startedAtMs) return;
    const id = setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [startedAtMs]);

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  async function handleStartSession() {
    const now = Date.now();
    await AsyncStorage.setItem(timerStorageKey, String(now));
    setStartedAtMs(now);
    setElapsedSec(0);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  async function handleFinishSession() {
    if (!plan) return;
    const currentDay = plan.dias[selectedDayIdx];
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    setFinishing(true);
    const duracion = Math.max(60, elapsedSec);
    const uniqueExercises = new Set(todayLogs.map((l) => l.ejercicio)).size;

    const { data, error } = await supabase
      .from("workout_sessions")
      .insert({
        user_id: user.id,
        fecha: todayIso,
        dia: currentDay.dia,
        duracion_seg: duracion,
        series_totales: todayLogs.length,
        ejercicios_completados: uniqueExercises,
      })
      .select("id, fecha, dia, duracion_seg, series_totales, ejercicios_completados")
      .single();

    setFinishing(false);

    if (error) {
      Alert.alert("Error", "No se pudo guardar la sesión.");
      return;
    }

    await AsyncStorage.removeItem(timerStorageKey);
    setStartedAtMs(null);
    setTodaySession(data as WorkoutSessionRow);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  async function handleSaveSet(ejercicio: string) {
    const entry = inputs[ejercicio] ?? { peso: "", reps: "", unidad: "kg" as LoadUnit };
    const pesoNum = Number(entry.peso.replace(",", "."));
    const repsNum = Number(entry.reps);

    if (Number.isNaN(pesoNum) || pesoNum < 0 || Number.isNaN(repsNum) || repsNum < 1) {
      Alert.alert("Datos incompletos", "Ingresa peso y repeticiones válidos.");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const existingForEx = todayLogs.filter((l) => l.ejercicio === ejercicio);
    const nextSet = existingForEx.length + 1;

    setSavingEx(ejercicio);
    const { data, error } = await supabase
      .from("workout_logs")
      .insert({
        user_id: user.id,
        fecha: todayIso,
        ejercicio,
        serie: nextSet,
        peso_kg: pesoNum,
        unidad_carga: entry.unidad,
        repeticiones: repsNum,
        rir: null,
      })
      .select("id, fecha, ejercicio, serie, peso_kg, unidad_carga, repeticiones, rir")
      .single();

    setSavingEx(null);

    if (error) {
      Alert.alert("Error", "No se pudo guardar la serie.");
      return;
    }

    setTodayLogs((prev) => [...prev, data as WorkoutLogRow]);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.ink} />
      </View>
    );
  }

  const currentDay = plan?.dias[selectedDayIdx];
  const sessionMatchesDay = todaySession && currentDay && todaySession.dia === currentDay.dia;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={theme.colors.ink}
        />
      }
    >
      {/* Metas diarias */}
      {target && (
        <View style={styles.card}>
          <Text style={styles.eyebrow}>META DIARIA · {objetivo.toUpperCase()}</Text>
          <View style={styles.kcalRow}>
            <Text style={styles.kcalValue}>
              {target.calorias.toLocaleString("en-US")}
            </Text>
            <Text style={styles.kcalUnit}>kcal</Text>
          </View>
          <View style={styles.macroRow}>
            <View style={styles.macroPill}>
              <Text style={styles.macroLabel}>Proteína</Text>
              <Text style={[styles.macroVal, { color: theme.colors.info }]}>
                {target.proteina_g}g
              </Text>
            </View>
            <View style={styles.macroPill}>
              <Text style={styles.macroLabel}>Carbs</Text>
              <Text style={[styles.macroVal, { color: theme.colors.success }]}>
                {target.carbohidratos_g}g
              </Text>
            </View>
            <View style={styles.macroPill}>
              <Text style={styles.macroLabel}>Grasa</Text>
              <Text style={[styles.macroVal, { color: theme.colors.warning }]}>
                {target.grasa_g}g
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Selector de día */}
      {plan && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayStrip}
        >
          {plan.dias.map((d, idx) => {
            const active = idx === selectedDayIdx;
            return (
              <Pressable
                key={d.dia}
                onPress={() => {
                  setSelectedDayIdx(idx);
                  void Haptics.selectionAsync();
                }}
                style={[styles.dayChip, active && styles.dayChipActive]}
              >
                <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>
                  {d.dia}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* Cronómetro / Estado de sesión */}
      {currentDay && (
        <View style={styles.card}>
          <Text style={styles.dayTitle}>{currentDay.dia}</Text>
          <Text style={styles.dayFocus}>{currentDay.enfoque}</Text>

          {sessionMatchesDay ? (
            <View style={styles.doneBanner}>
              <CheckCircle2 color={theme.colors.success} size={18} />
              <Text style={styles.doneText}>
                Completado · {formatDuration(todaySession.duracion_seg)} ·{" "}
                {todaySession.series_totales} series
              </Text>
            </View>
          ) : startedAtMs ? (
            <View style={styles.timerRow}>
              <View style={styles.timerBadge}>
                <Clock color={theme.colors.success} size={16} />
                <Text style={styles.timerText}>{formatDuration(elapsedSec)}</Text>
              </View>
              <Pressable
                onPress={handleFinishSession}
                disabled={finishing}
                style={({ pressed }) => [
                  styles.finishBtn,
                  pressed && { transform: [{ scale: 0.97 }] },
                ]}
              >
                <Square color="#000" size={14} fill="#000" />
                <Text style={styles.finishBtnText}>
                  {finishing ? "Guardando..." : "Finalizar"}
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={handleStartSession}
              style={({ pressed }) => [
                styles.startBtn,
                pressed && { transform: [{ scale: 0.97 }] },
              ]}
            >
              <Play color="#000" size={16} fill="#000" />
              <Text style={styles.startBtnText}>Iniciar entrenamiento</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Ejercicios */}
      {currentDay?.ejercicios.map((ex) => {
        const logsForEx = todayLogs.filter((l) => l.ejercicio === ex.ejercicio);
        const state = inputs[ex.ejercicio] ?? {
          peso: "",
          reps: "",
          unidad: "kg" as LoadUnit,
        };
        const isSaving = savingEx === ex.ejercicio;

        return (
          <View key={ex.ejercicio} style={styles.card}>
            <View style={styles.exHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.eyebrow}>{ex.grupo_muscular.toUpperCase()}</Text>
                <Text style={styles.exName}>{ex.ejercicio}</Text>
                <Text style={styles.exMeta}>
                  {ex.series} series · {ex.repeticiones} reps · RIR {ex.rir_objetivo}
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setShowAlt((p) => ({ ...p, [ex.ejercicio]: !p[ex.ejercicio] }));
                  void Haptics.selectionAsync();
                }}
                style={styles.altBtn}
              >
                <RefreshCw color={theme.colors.inkSecondary} size={15} />
              </Pressable>
            </View>

            {showAlt[ex.ejercicio] && (
              <View style={styles.altBox}>
                <Text style={styles.altText}>
                  Alternativa: {ex.alternativa_equipo_ocupado}
                </Text>
              </View>
            )}

            {logsForEx.length > 0 && (
              <View style={styles.loggedWrap}>
                {logsForEx.map((l) => (
                  <View key={l.id} style={styles.loggedChip}>
                    <Text style={styles.loggedText}>
                      S{l.serie}: {l.peso_kg} {l.unidad_carga} × {l.repeticiones}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.inputRow}>
              <TextInput
                placeholder="Peso"
                placeholderTextColor={theme.colors.inkTertiary}
                keyboardType="decimal-pad"
                value={state.peso}
                onChangeText={(peso) =>
                  setInputs((p) => ({
                    ...p,
                    [ex.ejercicio]: { ...state, peso },
                  }))
                }
                style={styles.numInput}
              />
              <TextInput
                placeholder="Reps"
                placeholderTextColor={theme.colors.inkTertiary}
                keyboardType="number-pad"
                value={state.reps}
                onChangeText={(reps) =>
                  setInputs((p) => ({
                    ...p,
                    [ex.ejercicio]: { ...state, reps },
                  }))
                }
                style={styles.numInput}
              />
            </View>

            <View style={styles.unitRow}>
              {UNITS.map((u) => {
                const active = state.unidad === u;
                return (
                  <Pressable
                    key={u}
                    onPress={() => {
                      setInputs((p) => ({
                        ...p,
                        [ex.ejercicio]: { ...state, unidad: u },
                      }));
                      void Haptics.selectionAsync();
                    }}
                    style={[styles.unitChip, active && styles.unitChipActive]}
                  >
                    <Text
                      style={[
                        styles.unitChipText,
                        active && styles.unitChipTextActive,
                      ]}
                    >
                      {u}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => handleSaveSet(ex.ejercicio)}
              disabled={isSaving}
              style={({ pressed }) => [
                styles.saveSetBtn,
                pressed && { transform: [{ scale: 0.97 }] },
                isSaving && { opacity: 0.6 },
              ]}
            >
              <Plus color="#000" size={16} />
              <Text style={styles.saveSetText}>
                {isSaving
                  ? "Guardando..."
                  : `Guardar serie ${logsForEx.length + 1}`}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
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
    gap: 12,
  },
  eyebrow: {
    color: theme.colors.inkSecondary,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0.8,
  },
  kcalRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  kcalValue: {
    color: theme.colors.ink,
    fontSize: 38,
    fontWeight: "700",
    letterSpacing: -1,
    fontVariant: ["tabular-nums"],
  },
  kcalUnit: { color: theme.colors.inkSecondary, fontSize: 15, fontWeight: "600" },
  macroRow: { flexDirection: "row", gap: 10 },
  macroPill: {
    flex: 1,
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  macroLabel: { color: theme.colors.inkSecondary, fontSize: 11 },
  macroVal: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  dayStrip: { gap: 8, paddingVertical: 2 },
  dayChip: {
    backgroundColor: theme.colors.surface1,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  dayChipActive: { backgroundColor: theme.colors.ctaBg },
  dayChipText: { color: theme.colors.inkSecondary, fontSize: 13, fontWeight: "600" },
  dayChipTextActive: { color: theme.colors.ctaInk },
  dayTitle: { color: theme.colors.ink, fontSize: 22, fontWeight: "700", letterSpacing: -0.5 },
  dayFocus: { color: theme.colors.inkSecondary, fontSize: 14, marginTop: -6 },
  startBtn: {
    backgroundColor: theme.colors.ctaBg,
    borderRadius: theme.radius.pill,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  startBtnText: { color: theme.colors.ctaInk, fontSize: 15, fontWeight: "700" },
  timerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  timerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 14,
    height: 44,
  },
  timerText: {
    color: theme.colors.ink,
    fontSize: 18,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  finishBtn: {
    flex: 1,
    backgroundColor: theme.colors.success,
    borderRadius: theme.radius.pill,
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  finishBtnText: { color: "#000", fontSize: 14, fontWeight: "700" },
  doneBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(48, 209, 88, 0.12)",
    borderRadius: theme.radius.md,
    padding: 12,
  },
  doneText: { color: theme.colors.success, fontSize: 13, fontWeight: "600" },
  exHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  exName: { color: theme.colors.ink, fontSize: 17, fontWeight: "700", marginTop: 2 },
  exMeta: { color: theme.colors.inkSecondary, fontSize: 13, marginTop: 2 },
  altBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  altBox: {
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.radius.md,
    padding: 10,
  },
  altText: { color: theme.colors.inkSecondary, fontSize: 13 },
  loggedWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  loggedChip: {
    backgroundColor: "rgba(48, 209, 88, 0.14)",
    borderRadius: theme.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  loggedText: {
    color: theme.colors.success,
    fontSize: 12,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  inputRow: { flexDirection: "row", gap: 10 },
  numInput: {
    flex: 1,
    backgroundColor: theme.colors.surface2,
    color: theme.colors.ink,
    borderRadius: theme.radius.md,
    height: 46,
    paddingHorizontal: 14,
    fontSize: 16,
    fontVariant: ["tabular-nums"],
  },
  unitRow: { flexDirection: "row", gap: 8 },
  unitChip: {
    flex: 1,
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.radius.pill,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  unitChipActive: { backgroundColor: theme.colors.surface3, borderWidth: 1, borderColor: "#fff" },
  unitChipText: { color: theme.colors.inkSecondary, fontSize: 12, fontWeight: "600" },
  unitChipTextActive: { color: theme.colors.ink },
  saveSetBtn: {
    backgroundColor: theme.colors.ctaBg,
    borderRadius: theme.radius.pill,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  saveSetText: { color: theme.colors.ctaInk, fontSize: 14, fontWeight: "700" },
});