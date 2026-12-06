import React from "react";
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { Activity, Check, ChevronRight, LogOut, ShieldCheck, UserRound, UserX } from "lucide-react-native";
import Colors from "@/constants/Colors";
import AppHeader from "@/components/AppHeader";
import { Text } from "@/components/ui/Text";
import { usePendingCount } from "@/hooks/useAdmin";
import { useAuth } from "@/lib/auth";
import { LANGUAGES, useI18n } from "@/lib/i18n";
import {
  DEFAULT_PREFS,
  fetchNotificationPrefs,
  saveNotificationPrefs,
  type NotificationPrefs,
} from "@/lib/notificationPrefs";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legal";
import { readThemeChoice, setThemeChoice, type ThemeChoice } from "@/lib/theme";

const THEMES: ThemeChoice[] = ["light", "dark", "system"];
// Thème de la session en cours (le changer relance l'app).
const theme = readThemeChoice();

// Paramètres : langue, compte, (notifications quand le flag
// "settings.notifications" sera activé et la fonction livrée). Le profil s'ouvre d'ici.
export default function SettingsScreen() {
  const { t, language, setLanguage } = useI18n();
  const router = useRouter();
  const { userId, profile, signOut, isModerator } = useAuth();
  const pending = usePendingCount();

  function confirmSignOut() {
    Alert.alert(t("App.settings.signOut"), undefined, [
      { text: t("App.cancel"), style: "cancel" },
      { text: t("App.settings.signOut"), style: "destructive", onPress: () => signOut() },
    ]);
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <AppHeader title={t("App.settings.title")} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.section}>{t("App.settings.language")}</Text>
        <View style={styles.card}>
          {LANGUAGES.map((l, i) => (
            <Pressable
              key={l.code}
              onPress={() => setLanguage(l.code)}
              style={[styles.row, i > 0 && styles.rowBorder]}
              android_ripple={{ color: Colors.ripple }}
              accessibilityState={{ selected: language === l.code }}
            >
              <Text style={[styles.rowText, language === l.code && styles.selected]}>{l.label}</Text>
              {language === l.code && <Check size={18} color={Colors.primary} />}
            </Pressable>
          ))}
        </View>

        {/* Thème : changer relance l'app une fraction de seconde (lib/theme.ts). */}
        <Text style={styles.section}>{t("App.settings.theme")}</Text>
        <View style={styles.card}>
          {THEMES.map((value, i) => (
            <Pressable
              key={value}
              onPress={() => value !== theme && void setThemeChoice(value)}
              style={[styles.row, i > 0 && styles.rowBorder]}
              android_ripple={{ color: Colors.ripple }}
              accessibilityState={{ selected: theme === value }}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowText, theme === value && styles.selected]}>
                  {t(`App.settings.themes.${value}`)}
                </Text>
                {value === "system" && <Text style={styles.rowSub}>{t("App.settings.themes.systemHint")}</Text>}
              </View>
              {theme === value && <Check size={18} color={Colors.primary} />}
            </Pressable>
          ))}
        </View>

        {userId && profile?.pseudo && <DailyNotifications userId={userId} />}

        <Text style={styles.section}>{t("App.settings.account")}</Text>
        <View style={styles.card}>
          {userId && profile?.pseudo ? (
            <>
              <Pressable
                onPress={() => router.push({ pathname: "/user/[id]", params: { id: userId } })}
                style={styles.row}
                android_ripple={{ color: Colors.ripple }}
              >
                <UserRound size={18} color={Colors.text} />
                <View style={styles.rowMain}>
                  <Text style={styles.rowText}>{t("App.settings.profile")}</Text>
                  <Text style={styles.rowSub}>{t("App.settings.signedInAs", { pseudo: profile.pseudo })}</Text>
                </View>
                <ChevronRight size={18} color={Colors.textMuted} />
              </Pressable>
              {isModerator && (
                <Pressable
                  onPress={() => router.push("/admin")}
                  style={[styles.row, styles.rowBorder]}
                  android_ripple={{ color: Colors.ripple }}
                >
                  <ShieldCheck size={18} color={Colors.primary} />
                  <Text style={[styles.rowText, styles.rowMain, styles.selected]}>{t("App.admin.title")}</Text>
                  {(pending.data ?? 0) > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{pending.data}</Text>
                    </View>
                  )}
                  <ChevronRight size={18} color={Colors.textMuted} />
                </Pressable>
              )}
              <Pressable
                onPress={() => router.push("/activity")}
                style={[styles.row, styles.rowBorder]}
                android_ripple={{ color: Colors.ripple }}
              >
                <Activity size={18} color={Colors.text} />
                <View style={styles.rowMain}>
                  <Text style={styles.rowText}>{t("App.activity.title")}</Text>
                  <Text style={styles.rowSub}>{t("App.activity.settingsSub")}</Text>
                </View>
                <ChevronRight size={18} color={Colors.textMuted} />
              </Pressable>
              <Pressable
                onPress={confirmSignOut}
                style={[styles.row, styles.rowBorder]}
                android_ripple={{ color: Colors.ripple }}
              >
                <LogOut size={18} color={Colors.secondary} />
                <Text style={[styles.rowText, styles.rowMain, { color: Colors.secondary }]}>
                  {t("App.settings.signOut")}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.push("/delete-account")}
                style={[styles.row, styles.rowBorder]}
                android_ripple={{ color: "rgba(210,16,52,0.06)" }}
              >
                <UserX size={18} color={Colors.secondary} />
                <Text style={[styles.rowText, styles.rowMain, { color: Colors.secondary }]}>
                  {t("App.profile.deleteAccount")}
                </Text>
                <ChevronRight size={18} color={Colors.textMuted} />
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={() => router.push("/account")}
              style={styles.row}
              android_ripple={{ color: Colors.ripple }}
            >
              <UserRound size={18} color={Colors.primary} />
              <Text style={[styles.rowText, styles.rowMain, styles.selected]}>
                {userId ? t("App.account.pseudoTitle") : t("App.settings.signIn")}
              </Text>
              <ChevronRight size={18} color={Colors.textMuted} />
            </Pressable>
          )}
        </View>

        <Text style={styles.section}>{t("App.settings.about")}</Text>
        <View style={[styles.card, styles.about]}>
          <Text style={styles.paragraph}>{t("App.settings.aboutText")}</Text>
          <Text style={styles.muted}>{t("App.dataSource")}</Text>
        </View>
        <View style={styles.card}>
          <Pressable onPress={() => Linking.openURL(TERMS_URL)} style={styles.row} android_ripple={{ color: Colors.ripple }}>
            <Text style={[styles.rowText, styles.rowMain]}>{t("App.legal.terms")}</Text>
            <ChevronRight size={18} color={Colors.textMuted} />
          </Pressable>
          <Pressable
            onPress={() => Linking.openURL(PRIVACY_URL)}
            style={[styles.row, styles.rowBorder]}
            android_ripple={{ color: Colors.ripple }}
          >
            <Text style={[styles.rowText, styles.rowMain]}>{t("App.legal.privacy")}</Text>
            <ChevronRight size={18} color={Colors.textMuted} />
          </Pressable>
        </View>

        <Text style={styles.version}>
          Konbit 509 · {t("App.version", { version: Constants.expoConfig?.version ?? "" })}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

// Notifications du jour : publication du moment (midi, soir) et gourde (matin).
function DailyNotifications({ userId }: { userId: string }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const key = ["notificationPrefs", userId];
  const prefs = useQuery({ queryKey: key, queryFn: () => fetchNotificationPrefs(userId) });
  const save = useMutation({
    mutationFn: (next: NotificationPrefs) => saveNotificationPrefs(userId, next),
    onMutate: (next) => {
      const previous = queryClient.getQueryData<NotificationPrefs>(key);
      queryClient.setQueryData(key, next);
      return { previous };
    },
    onError: (_e, _next, context) => queryClient.setQueryData(key, context?.previous),
  });
  const current = prefs.data ?? DEFAULT_PREFS;
  const rows: { field: keyof NotificationPrefs; label: string; sub: string }[] = [
    { field: "trending", label: t("App.settings.notifTrending"), sub: t("App.settings.notifTrendingSub") },
    { field: "daily_rate", label: t("App.settings.notifRate"), sub: t("App.settings.notifRateSub") },
  ];

  return (
    <>
      <Text style={styles.section}>{t("App.settings.notifications")}</Text>
      <View style={styles.card}>
        {rows.map((row, i) => (
          <View key={row.field} style={[styles.row, i > 0 && styles.rowBorder]}>
            <View style={styles.rowMain}>
              <Text style={styles.rowText}>{row.label}</Text>
              <Text style={styles.rowSub}>{row.sub}</Text>
            </View>
            <Switch
              value={current[row.field]}
              disabled={prefs.isLoading}
              onValueChange={(on) => save.mutate({ ...current, [row.field]: on })}
              trackColor={{ true: Colors.primary, false: Colors.border }}
              thumbColor="#FFFFFF"
              accessibilityLabel={row.label}
            />
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surfaceWarm },
  content: { padding: 16, gap: 8 },
  section: { fontSize: 12, fontWeight: "700", color: Colors.textMuted, textTransform: "uppercase", marginTop: 12 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.borderSoft, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  rowMain: { flex: 1 },
  rowText: { fontSize: 16, color: Colors.text },
  rowSub: { fontSize: 13, color: Colors.textMuted },
  selected: { color: Colors.primary, fontWeight: "700" },
  about: { padding: 16, gap: 10 },
  paragraph: { fontSize: 14, lineHeight: 21, color: Colors.textLight },
  muted: { fontSize: 12, color: Colors.textMuted },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: Colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  version: { textAlign: "center", fontSize: 12, color: Colors.textMuted, marginTop: 16 },
});
