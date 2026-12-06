import { supabase } from "./supabase";

// Notifications du jour (gourde le matin, publication du moment midi et
// soir), envoyées par la fonction Edge daily-push. Pas de ligne en base =
// tout activé. Schéma : supabase/migrations/20261207120000_daily_push.sql.
export interface NotificationPrefs {
  trending: boolean;
  daily_rate: boolean;
}

export const DEFAULT_PREFS: NotificationPrefs = { trending: true, daily_rate: true };

export async function fetchNotificationPrefs(userId: string): Promise<NotificationPrefs> {
  const { data, error } = await supabase
    .from("notification_prefs")
    .select("trending, daily_rate")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return (data as NotificationPrefs | null) ?? DEFAULT_PREFS;
}

export async function saveNotificationPrefs(userId: string, prefs: NotificationPrefs) {
  const { error } = await supabase
    .from("notification_prefs")
    .upsert({ user_id: userId, ...prefs }, { onConflict: "user_id" });
  if (error) throw error;
}

// « Je suis dans l'app » : la publication du moment n'est pas envoyée à qui
// l'a ouverte dans les 3 dernières heures. Au plus un appel toutes les
// 5 minutes (le serveur limite aussi les écritures).
let lastTouch = 0;
export async function touchActivity() {
  const now = Date.now();
  if (now - lastTouch < 5 * 60_000) return;
  lastTouch = now;
  await supabase.rpc("touch_activity");
}
