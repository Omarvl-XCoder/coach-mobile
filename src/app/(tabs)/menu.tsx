import { theme } from "@/constants/coachTheme";
import { supabase } from "@/lib/supabase";
import type { NutritionTarget } from "@/types/coach";
import * as Haptics from "expo-haptics";
import { Check, Send, Trash2 } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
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
import Svg, { Circle } from "react-native-svg";

const API_URL = "https://coach-nine-tau.vercel.app/api/nutrition/chat";

interface ShoppingSection {
  categoria: string;
  items: string[];
}

interface FoodRow {
  id: string;
  descripcion?: string;
  alimento?: string;
  calorias?: number;
  kcal?: number;
  proteina_g?: number;
  carbohidratos_g?: number;
  grasa_g?: number;
}

export default function MenuScreen() {
  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
  }).format(new Date());

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [target, setTarget] = useState<NutritionTarget | null>(null);
  const [foods, setFoods] = useState<FoodRow[]>([]);
  const [shopping, setShopping] = useState<ShoppingSection[]>([]);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [aiReply, setAiReply] = useState<string | null>(null);

  const load = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [targetRes, foodsRes, mealRes] = await Promise.all([
      supabase
        .from("nutrition_targets")
        .select("calorias, proteina_g, carbohidratos_g, grasa_g")
        .eq("user_id", user.id)
        .order("vigente_desde", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("food_logs")
        .select("*")
        .eq("user_id", user.id)
        .eq("fecha", todayIso)
        .order("created_at", { ascending: false }),
      supabase
        .from("meal_plans")
        .select("lista_compras")
        .eq("user_id", user.id)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (targetRes.data) setTarget(targetRes.data as NutritionTarget);
    setFoods((foodsRes.data ?? []) as FoodRow[]);
    setShopping((mealRes.data?.lista_compras ?? []) as ShoppingSection[]);
  }, [todayIso]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  async function handleSendFood() {
    const text = prompt.trim();
    if (!text || sending) return;

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) {
      Alert.alert("Sesión expirada", "Vuelve a iniciar sesión.");
      return;
    }

    setSending(true);
    setAiReply(null);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ message: text }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "No se pudo registrar la comida.");
      }

      setPrompt("");
      if (typeof data?.reply === "string") {
        setAiReply(data.reply);
      } else if (typeof data?.mensaje === "string") {
        setAiReply(data.mensaje);
      }

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error de conexión.";
      Alert.alert("No se pudo registrar", msg);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteFood(id: string) {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { error } = await supabase.from("food_logs").delete().eq("id", id);
    if (error) {
      Alert.alert("Error", "No se pudo eliminar el registro.");
      return;
    }
    setFoods((prev) => prev.filter((f) => f.id !== id));
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.ink} />
      </View>
    );
  }

  const eatenKcal = foods.reduce((s, f) => s + Number(f.calorias ?? f.kcal ?? 0), 0);
  const eatenP = foods.reduce((s, f) => s + Number(f.proteina_g ?? 0), 0);
  const eatenC = foods.reduce((s, f) => s + Number(f.carbohidratos_g ?? 0), 0);
  const eatenG = foods.reduce((s, f) => s + Number(f.grasa_g ?? 0), 0);

  const goalKcal = target?.calorias || 3000;
  const pct = Math.min(1, eatenKcal / goalKcal);
  const size = 148;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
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
      {/* Anillo de calorías de hoy */}
      <View style={[styles.card, { alignItems: "center" }]}>
        <Text style={styles.eyebrow}>CALORÍAS DE HOY</Text>
        <View style={styles.ringWrap}>
          <Svg width={size} height={size}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={theme.colors.surface3}
              strokeWidth={stroke}
              fill="none"
            />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={theme.colors.success}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={circumference * (1 - pct)}
              strokeLinecap="round"
              rotation="-90"
              origin={`${size / 2}, ${size / 2}`}
            />
          </Svg>
          <View style={styles.ringCenter}>
            <Text style={styles.ringVal}>{Math.round(eatenKcal)}</Text>
            <Text style={styles.ringSub}>de {goalKcal}</Text>
          </View>
        </View>

        {target && (
          <View style={styles.macroRow}>
            <View style={styles.macroBox}>
              <Text style={styles.macroLbl}>Prot</Text>
              <Text style={[styles.macroNum, { color: theme.colors.info }]}>
                {Math.round(eatenP)}/{target.proteina_g}g
              </Text>
            </View>
            <View style={styles.macroBox}>
              <Text style={styles.macroLbl}>Carbs</Text>
              <Text style={[styles.macroNum, { color: theme.colors.success }]}>
                {Math.round(eatenC)}/{target.carbohidratos_g}g
              </Text>
            </View>
            <View style={styles.macroBox}>
              <Text style={styles.macroLbl}>Grasa</Text>
              <Text style={[styles.macroNum, { color: theme.colors.warning }]}>
                {Math.round(eatenG)}/{target.grasa_g}g
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Chat IA de macros */}
      <View style={styles.card}>
        <Text style={styles.eyebrow}>REGISTRAR CON IA (USA EL MIC DEL TECLADO)</Text>
        <View style={styles.chatRow}>
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholder="Ej. 3 huevos con 2 tortillas y un licuado"
            placeholderTextColor={theme.colors.inkTertiary}
            multiline
            style={styles.chatInput}
          />
          <Pressable
            onPress={handleSendFood}
            disabled={sending || !prompt.trim()}
            style={({ pressed }) => [
              styles.sendBtn,
              pressed && { transform: [{ scale: 0.95 }] },
              (sending || !prompt.trim()) && { opacity: 0.45 },
            ]}
          >
            {sending ? (
              <ActivityIndicator color="#000" size="small" />
            ) : (
              <Send color="#000" size={18} />
            )}
          </Pressable>
        </View>
        {aiReply ? <Text style={styles.aiReply}>{aiReply}</Text> : null}
      </View>

      {/* Comidas registradas hoy */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Comidas de hoy ({foods.length})</Text>
        {foods.length === 0 ? (
          <Text style={styles.muted}>
            Aún no hay comidas registradas hoy. Escribe o dicta tu comida arriba.
          </Text>
        ) : (
          foods.map((f) => (
            <View key={f.id} style={styles.foodRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.foodName}>
                  {f.descripcion || f.alimento || "Comida"}
                </Text>
                <Text style={styles.foodSub}>
                  {Math.round(Number(f.calorias ?? f.kcal ?? 0))} kcal · P{" "}
                  {Math.round(Number(f.proteina_g ?? 0))}g · C{" "}
                  {Math.round(Number(f.carbohidratos_g ?? 0))}g · G{" "}
                  {Math.round(Number(f.grasa_g ?? 0))}g
                </Text>
              </View>
              <Pressable
                onPress={() => handleDeleteFood(f.id)}
                hitSlop={8}
                style={styles.delBtn}
              >
                <Trash2 color={theme.colors.inkSecondary} size={16} />
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* Lista del súper */}
      {shopping.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Lista del súper</Text>
          {shopping.map((sec) => (
            <View key={sec.categoria} style={{ gap: 8 }}>
              <Text style={styles.eyebrow}>{sec.categoria.toUpperCase()}</Text>
              {sec.items.map((item) => {
                const key = `${sec.categoria}-${item}`;
                const isDone = Boolean(checked[key]);
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      setChecked((p) => ({ ...p, [key]: !p[key] }));
                      void Haptics.selectionAsync();
                    }}
                    style={styles.shopItem}
                  >
                    <View style={[styles.checkbox, isDone && styles.checkboxDone]}>
                      {isDone ? <Check color="#000" size={14} /> : null}
                    </View>
                    <Text
                      style={[
                        styles.shopText,
                        isDone && {
                          textDecorationLine: "line-through",
                          color: theme.colors.inkTertiary,
                        },
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.colors.canvas },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  center: { flex: 1, backgroundColor: theme.colors.canvas, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: theme.colors.surface1, borderRadius: theme.radius.lg, padding: 18, gap: 12 },
  eyebrow: { color: theme.colors.inkSecondary, fontSize: 11, fontWeight: "600", letterSpacing: 0.8 },
  ringWrap: { alignItems: "center", justifyContent: "center", marginVertical: 4 },
  ringCenter: { position: "absolute", alignItems: "center" },
  ringVal: { color: theme.colors.ink, fontSize: 30, fontWeight: "700", fontVariant: ["tabular-nums"] },
  ringSub: { color: theme.colors.inkSecondary, fontSize: 12 },
  macroRow: { flexDirection: "row", gap: 8, width: "100%" },
  macroBox: { flex: 1, backgroundColor: theme.colors.surface2, borderRadius: theme.radius.md, padding: 10, alignItems: "center" },
  macroLbl: { color: theme.colors.inkSecondary, fontSize: 11 },
  macroNum: { fontSize: 13, fontWeight: "700", marginTop: 2, fontVariant: ["tabular-nums"] },
  chatRow: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  chatInput: {
    flex: 1,
    minHeight: 46,
    maxHeight: 100,
    backgroundColor: theme.colors.surface2,
    color: theme.colors.ink,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: theme.colors.ctaBg,
    alignItems: "center",
    justifyContent: "center",
  },
  aiReply: { color: theme.colors.success, fontSize: 13, lineHeight: 19 },
  sectionTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: "700" },
  muted: { color: theme.colors.inkSecondary, fontSize: 13, lineHeight: 19 },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: theme.colors.surface2,
    borderRadius: theme.radius.md,
    padding: 12,
  },
  foodName: { color: theme.colors.ink, fontSize: 14, fontWeight: "600" },
  foodSub: { color: theme.colors.inkSecondary, fontSize: 12, marginTop: 2, fontVariant: ["tabular-nums"] },
  delBtn: { padding: 6 },
  shopItem: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: theme.colors.inkTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxDone: { backgroundColor: theme.colors.success, borderColor: theme.colors.success },
  shopText: { color: theme.colors.ink, fontSize: 14, flex: 1 },
});