// En premier : les rapports de plantage démarrent avant tout le reste.
import { navigationIntegration, setMonitoringUser, wrapRoot } from "@/lib/monitoring";
import { Stack, useNavigationContainerRef } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useFonts } from "expo-font";
import { useEffect, useState } from "react";
import "react-native-reanimated";
import "../globals.css";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { KeyboardProvider } from "react-native-keyboard-controller";
import AnimationScreen from "@/components/AnimationScreen";
import Colors from "@/constants/Colors";
import PushManager from "@/components/PushManager";
import { FONT_ASSETS } from "@/components/ui/Text";
import { useAppState } from "@/hooks/useAppState";
import { useOnlineManager } from "@/hooks/useOnlineManager";
import { useUsagePing } from "@/hooks/useUsagePing";
import { AuthProvider, useAuth } from "@/lib/auth";
import { I18nProvider, useI18n } from "@/lib/i18n";
import { LocalStateProvider, useLocalState } from "@/lib/localState";
import { followSystemTheme } from "@/lib/theme";

// Les fonctions mises de côté (ancien code Supabase, messages…) sont dans later/.

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    // gcTime long : le cache est gardé sur le téléphone (voir persister) pour
    // afficher le dernier fil connu même sans réseau.
    queries: { retry: 2, refetchOnReconnect: true, gcTime: 24 * 3600e3 },
    // Pas de retry automatique sur les écritures : un refus (429…) ne doit pas boucler.
    mutations: { retry: 0 },
  },
});

const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: "konbit509-query-cache" });

function RootLayout() {
  useOnlineManager();
  useAppState();

  // Écrans visités, joints aux rapports de plantage.
  const navigationRef = useNavigationContainerRef();
  useEffect(() => {
    if (navigationRef) navigationIntegration.registerNavigationContainer(navigationRef);
  }, [navigationRef]);

  return (
    // Clavier : avec l'affichage plein écran d'Android (edge-to-edge, SDK 56),
    // le système ne remonte plus les champs. KeyboardProvider suit le clavier
    // pour les zones KeyboardScroll / KeyboardAvoidingView de l'app.
    <KeyboardProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{ persister, maxAge: 24 * 3600e3, buster: "v3" }}
      >
        <I18nProvider>
          <LocalStateProvider>
            <AuthProvider>
              <AppGate />
            </AuthProvider>
          </LocalStateProvider>
        </I18nProvider>
      </PersistQueryClientProvider>
    </KeyboardProvider>
  );
}

// Sentry entoure toute l'app : un plantage de rendu est rapporté avec son contexte.
export default wrapRoot(RootLayout);

// L'intro Lottie joue pendant le chargement (polices, langue, jeton, session).
function AppGate() {
  const [fontsLoaded] = useFonts(FONT_ASSETS);
  const i18n = useI18n();
  const local = useLocalState();
  const auth = useAuth();
  const [animationFinished, setAnimationFinished] = useState(false);
  useUsagePing(auth.ready ? auth.userId : null);

  // Rapports de plantage : l'uuid du compte connecté, rien d'autre.
  useEffect(() => {
    if (auth.ready) setMonitoringUser(auth.userId);
  }, [auth.ready, auth.userId]);

  useEffect(() => {
    SplashScreen.hideAsync();
    // Fond de la fenêtre aux couleurs du thème (évite un éclair blanc entre les écrans).
    void SystemUI.setBackgroundColorAsync(Colors.surfaceWarm);
    // Thème « Otomatik » : suit le téléphone s'il change pendant l'utilisation.
    return followSystemTheme();
  }, []);

  if (!animationFinished || !fontsLoaded || !i18n.ready || !local.ready || !auth.ready) {
    return <AnimationScreen onAnimationFinish={() => setAnimationFinished(true)} />;
  }

  return (
    <>
      {/* Push : enregistrement du téléphone et ouverture des notifications touchées. */}
      <PushManager />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.surfaceWarm } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="compose" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="compose-konbit" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="compose-article" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="biznis/[slug]" />
        <Stack.Screen name="biznis-edit" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="biznis-item" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="account" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="report-incident" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="konbit/[id]" />
        <Stack.Screen name="user/[id]/index" />
        <Stack.Screen name="user/[id]/follows" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="announcement/[id]" />
        <Stack.Screen name="activity" />
        <Stack.Screen name="admin/index" />
        <Stack.Screen name="admin/reports" />
        <Stack.Screen name="admin/report" />
        <Stack.Screen name="admin/users" />
        <Stack.Screen name="admin/user/[id]" />
        <Stack.Screen name="admin/announce" />
        <Stack.Screen name="profile-edit" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="delete-account" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="rates" />
        <Stack.Screen name="weather" />
        <Stack.Screen name="auth-callback" />
        <Stack.Screen name="reset-password" />
      </Stack>
    </>
  );
}
