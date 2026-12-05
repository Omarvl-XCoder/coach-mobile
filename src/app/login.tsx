import { theme } from "@/constants/coachTheme";
import { supabase } from "@/lib/supabase";
import * as Haptics from "expo-haptics";
import { useState } from "react";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    setError(null);
    if (!email.trim() || !password) {
      setError("Ingresa tu correo y contraseña.");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    setLoading(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (signInError) {
      setError("Credenciales incorrectas o problema de conexión.");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.dot} />
            <Text style={styles.brand}>Coach</Text>
          </View>
          <Text style={styles.title}>Inicia sesión</Text>
          <Text style={styles.subtitle}>
            Tu rutina, macros y progreso sincronizados con Supabase.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Correo</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="tu@correo.com"
            placeholderTextColor={theme.colors.inkTertiary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            style={styles.input}
          />

          <Text style={[styles.label, { marginTop: 14 }]}>Contraseña</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            placeholderTextColor={theme.colors.inkTertiary}
            secureTextEntry
            style={styles.input}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            onPress={handleLogin}
            disabled={loading}
            style={({ pressed }) => [
              styles.button,
              pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 },
              loading && { opacity: 0.6 },
            ]}
          >
            {loading ? (
              <ActivityIndicator color={theme.colors.ctaInk} />
            ) : (
              <Text style={styles.buttonText}>Entrar</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.canvas },
  container: { flex: 1, justifyContent: "center", paddingHorizontal: 20 },
  header: { marginBottom: 24 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.ink },
  brand: { color: theme.colors.ink, fontSize: 16, fontWeight: "700", letterSpacing: -0.4 },
  title: { color: theme.colors.ink, fontSize: 34, fontWeight: "700", letterSpacing: -1 },
  subtitle: { color: theme.colors.inkSecondary, fontSize: 15, marginTop: 6, lineHeight: 21 },
  card: {
    backgroundColor: theme.colors.surface1,
    borderRadius: theme.radius.lg,
    padding: 20,
  },
  label: {
    color: theme.colors.inkSecondary,
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  input: {
    backgroundColor: theme.colors.surface2,
    color: theme.colors.ink,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 16,
  },
  error: {
    color: theme.colors.danger,
    fontSize: 13,
    marginTop: 12,
  },
  button: {
    marginTop: 20,
    backgroundColor: theme.colors.ctaBg,
    borderRadius: theme.radius.pill,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: theme.colors.ctaInk,
    fontSize: 16,
    fontWeight: "700",
  },
});