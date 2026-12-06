import React, { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect, useRouter } from "expo-router";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useQueryClient } from "@tanstack/react-query";
import * as Burnt from "burnt";
import { ImagePlus, MapPin, X } from "lucide-react-native";
import Colors from "@/constants/Colors";
import CommunePicker from "@/components/konbit/CommunePicker";
import RestrictionBanner, { useRestriction } from "@/components/konbit509/RestrictionBanner";
import KeyboardScroll from "@/components/ui/KeyboardScroll";
import LinkedText from "@/components/ui/LinkedText";
import { Text, TextInput } from "@/components/ui/Text";
import { useCommunes } from "@/hooks/useKonbit";
import { useAuth } from "@/lib/auth";
import {
  ARTICLE_LIMITS,
  ArticleError,
  articleProblem,
  autoSummary,
  parseArticleText,
  publishArticle,
  readMinutes,
  takeArticleHandoff,
  type ArticleBlock,
} from "@/lib/articles";
import { compressImage, type CompressedImage } from "@/lib/imageCompression";
import { useI18n } from "@/lib/i18n";
import { uploadKonbitImage } from "@/lib/konbits";
import { COMMUNITY_RULES_URL } from "@/lib/legal";

// Commune « tout le pays » (comme dans compose.tsx).
const NATIONAL = "national";

// Écrire un article depuis l'app (comme « Ekri yon atik » sur le site) :
// couverture, titre, texte libre (lignes vides = paragraphes, ligne courte =
// sous-titre, « - » = liste), aperçu, résumé pour le fil, commune.
// Ouvert depuis l'écran Pibliye : le texte déjà écrit devient le début.
export default function ComposeArticleScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { canPost, userId } = useAuth();
  const communes = useCommunes();
  const restriction = useRestriction();
  // Texte et commune venus de l'écran Pibliye, s'il y en a.
  const [from] = useState(takeArticleHandoff);

  const [title, setTitle] = useState("");
  const [text, setText] = useState(from?.body ?? "");
  const [cover, setCover] = useState<CompressedImage | null>(null);
  const [summaryEdit, setSummaryEdit] = useState<string | null>(null);
  const [communeSlug, setCommuneSlug] = useState(from?.commune ?? "");
  const [pickCommune, setPickCommune] = useState(false);
  const [preview, setPreview] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blocks = useMemo(() => parseArticleText(text), [text]);
  const summary = summaryEdit ?? autoSummary(blocks);
  const words = useMemo(
    () =>
      blocks
        .flatMap((b) => (b.type === "ul" ? b.items : b.type === "img" ? [] : [b.text]))
        .join(" ")
        .split(/\s+/)
        .filter(Boolean).length,
    [blocks],
  );

  if (!canPost) return <Redirect href="/account" />;

  const dirty = !!(title.trim() || text.trim() || cover);
  const canSubmit = !sending && !preparing && !restriction.blocked;

  function close() {
    if (!dirty || sending) return router.back();
    Alert.alert(t("App.articleEditor.discardTitle"), t("App.articleEditor.discardBody"), [
      { text: t("App.articleEditor.keep"), style: "cancel" },
      { text: t("App.articleEditor.discard"), style: "destructive", onPress: () => router.back() },
    ]);
  }

  async function pickCover() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    if (result.canceled) return;
    const asset = result.assets[0];
    setError(null);
    setPreparing(true);
    try {
      setCover(await compressImage(asset.uri, asset.width, asset.height));
    } catch {
      setError(t("App.compose.imageError"));
    } finally {
      setPreparing(false);
    }
  }

  async function publish() {
    if (!canSubmit || !userId) return;
    const problem = articleProblem(title, blocks, summary);
    if (problem) {
      setError(t(`App.articleEditor.${problem.key}`, problem.values));
      return;
    }
    setError(null);
    setSending(true);
    try {
      const uploaded = cover ? await uploadKonbitImage(userId, cover) : null;
      const id = await publishArticle({
        summary,
        communeSlug: communeSlug || NATIONAL,
        title,
        cover: uploaded ? { path: uploaded.path, width: uploaded.width, height: uploaded.height } : null,
        blocks,
      });
      await queryClient.invalidateQueries({ queryKey: ["konbits"] });
      Burnt.toast({ title: t("App.articleEditor.published"), preset: "done" });
      router.replace(`/konbit/${id}`);
    } catch (e) {
      setError(t(`App.articleEditor.errors.${e instanceof ArticleError ? e.code : "failed"}`));
    } finally {
      setSending(false);
    }
  }

  const communeLabel = communes.data?.find((c) => c.slug === communeSlug)?.name ?? communeSlug;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Pressable onPress={close} hitSlop={12} accessibilityLabel={t("App.close")}>
          <X size={24} color={Colors.text} />
        </Pressable>
        <Text style={styles.screenTitle}>{t("App.articleEditor.title")}</Text>
        <Pressable
          onPress={publish}
          disabled={!canSubmit}
          style={[styles.publish, !canSubmit && styles.publishDisabled]}
          android_ripple={{ color: "rgba(255,255,255,0.25)" }}
          accessibilityRole="button"
        >
          {sending && <ActivityIndicator size="small" color={Colors.textInverse} />}
          <Text style={styles.publishText}>{sending ? t("App.compose.publishing") : t("App.compose.publish")}</Text>
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {(["write", "preview"] as const).map((tab) => {
          const active = (tab === "preview") === preview;
          return (
            <Pressable
              key={tab}
              onPress={() => setPreview(tab === "preview")}
              style={[styles.tab, active && styles.tabActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{t(`App.articleEditor.${tab}`)}</Text>
            </Pressable>
          );
        })}
      </View>

      <KeyboardScroll contentContainerStyle={styles.content}>
        {restriction.blocked && <RestrictionBanner message={restriction.message} />}

        {preview ? (
          <ArticlePreviewBody
            title={title}
            cover={cover}
            blocks={blocks}
            minutes={readMinutes(words)}
            empty={!title.trim() && blocks.length === 0}
          />
        ) : (
          <>
            {cover ? (
              <View style={styles.coverWrap}>
                <Image source={{ uri: cover.uri }} style={styles.cover} contentFit="cover" />
                <View style={styles.coverActions}>
                  <Pressable onPress={pickCover} style={styles.coverButton} hitSlop={6}>
                    <Text style={styles.coverButtonText}>{t("App.articleEditor.changeCover")}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setCover(null)}
                    style={styles.coverRemove}
                    hitSlop={6}
                    accessibilityLabel={t("App.compose.removeImage")}
                  >
                    <X size={16} color={Colors.textInverse} />
                  </Pressable>
                </View>
              </View>
            ) : (
              <Pressable onPress={pickCover} disabled={preparing} style={styles.coverEmpty} accessibilityRole="button">
                {preparing ? (
                  <ActivityIndicator color={Colors.primary} />
                ) : (
                  <>
                    <ImagePlus size={22} color={Colors.textMuted} />
                    <Text style={styles.coverEmptyText}>{t("App.articleEditor.cover")}</Text>
                  </>
                )}
              </Pressable>
            )}

            <TextInput
              value={title}
              onChangeText={(v) => setTitle(v.replace(/\n/g, " ").slice(0, ARTICLE_LIMITS.title))}
              placeholder={t("App.articleEditor.titlePlaceholder")}
              maxLength={ARTICLE_LIMITS.title}
              multiline
              underlineColorAndroid="transparent"
              style={styles.titleInput}
            />

            <Text style={styles.hint}>{t("App.articleEditor.formatHint")}</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t("App.articleEditor.bodyPlaceholder")}
              multiline
              autoFocus={!from?.body}
              underlineColorAndroid="transparent"
              style={styles.bodyInput}
            />

            <View style={styles.section}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>{t("App.articleEditor.summary")}</Text>
                <Text style={[styles.count, summary.length > ARTICLE_LIMITS.summary && styles.countOver]}>
                  {summary.length}/{ARTICLE_LIMITS.summary}
                </Text>
              </View>
              <TextInput
                value={summary}
                onChangeText={(v) => setSummaryEdit(v)}
                multiline
                underlineColorAndroid="transparent"
                style={styles.summaryInput}
              />
              <View style={styles.rowBetween}>
                <Text style={styles.hintSmall}>{t("App.articleEditor.summaryHint")}</Text>
                {summaryEdit !== null && (
                  <Pressable onPress={() => setSummaryEdit(null)} hitSlop={8}>
                    <Text style={styles.link}>{t("App.articleEditor.summaryAuto")}</Text>
                  </Pressable>
                )}
              </View>
            </View>

            <View style={styles.section}>
              {communeSlug ? (
                <View style={styles.communeChip}>
                  <MapPin size={14} color={Colors.primary} />
                  <Text style={styles.communeChipText}>{communeLabel}</Text>
                  <Pressable onPress={() => setCommuneSlug("")} hitSlop={10} accessibilityLabel={t("App.close")}>
                    <X size={14} color={Colors.primary} />
                  </Pressable>
                </View>
              ) : (
                <Pressable onPress={() => setPickCommune((v) => !v)} style={styles.communeButton} hitSlop={6}>
                  <MapPin size={18} color={Colors.primary} />
                  <Text style={styles.link}>{t("App.articleEditor.commune")}</Text>
                </Pressable>
              )}
              {pickCommune && !communeSlug && (
                <CommunePicker
                  communes={(communes.data ?? []).filter((c) => c.slug !== NATIONAL)}
                  value={communeSlug}
                  onChange={(slug) => {
                    setCommuneSlug(slug);
                    setPickCommune(false);
                  }}
                  placeholder={t("App.compose.addCommune")}
                />
              )}
            </View>
          </>
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <LinkedText
          style={styles.rules}
          text={t("App.compose.rules")}
          links={{ rules: { label: t("App.legal.communityRules"), url: COMMUNITY_RULES_URL } }}
        />
      </KeyboardScroll>
    </SafeAreaView>
  );
}

// Aperçu : la même mise en page que la lecture (components/konbit509/Article.tsx).
function ArticlePreviewBody({
  title,
  cover,
  blocks,
  minutes,
  empty,
}: {
  title: string;
  cover: CompressedImage | null;
  blocks: ArticleBlock[];
  minutes: number;
  empty: boolean;
}) {
  const { t } = useI18n();
  if (empty) return <Text style={styles.hint}>{t("App.articleEditor.previewEmpty")}</Text>;
  return (
    <View style={styles.preview}>
      {cover && <Image source={{ uri: cover.uri }} style={styles.cover} contentFit="cover" />}
      <Text style={styles.pTitle}>{title.trim()}</Text>
      <Text style={styles.pMeta}>{t("App.article.minutes", { minutes })}</Text>
      {blocks.map((b, i) => {
        if (b.type === "h2")
          return (
            <Text key={i} style={styles.pHeading}>
              {b.text}
            </Text>
          );
        if (b.type === "p")
          return (
            <Text key={i} style={styles.pParagraph}>
              {b.text}
            </Text>
          );
        if (b.type === "ul")
          return (
            <View key={i} style={styles.pList}>
              {b.items.map((item, j) => (
                <View key={j} style={styles.pListItem}>
                  <Text style={styles.pBullet}>•</Text>
                  <Text style={[styles.pParagraph, { flex: 1 }]}>{item}</Text>
                </View>
              ))}
            </View>
          );
        return null;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.surface },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  screenTitle: { flex: 1, fontSize: 17, fontWeight: "800", color: Colors.text },
  publish: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 9,
    overflow: "hidden",
  },
  publishDisabled: { opacity: 0.4 },
  publishText: { color: Colors.textInverse, fontWeight: "700", fontSize: 15 },
  tabs: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 12,
    backgroundColor: Colors.surfaceMuted,
    padding: 3,
  },
  tab: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 10 },
  tabActive: { backgroundColor: Colors.surface },
  tabText: { fontSize: 14, fontWeight: "700", color: Colors.textMuted },
  tabTextActive: { color: Colors.text },
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 14 },
  coverEmpty: {
    aspectRatio: 16 / 6,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  coverEmptyText: { fontSize: 14, fontWeight: "600", color: Colors.textMuted },
  coverWrap: { borderRadius: 16, overflow: "hidden" },
  cover: { width: "100%", aspectRatio: 16 / 9, borderRadius: 16, backgroundColor: Colors.surfaceMuted },
  coverActions: { position: "absolute", top: 8, right: 8, flexDirection: "row", gap: 8 },
  coverButton: { backgroundColor: "rgba(0,0,0,0.65)", borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 },
  coverButtonText: { color: Colors.textInverse, fontWeight: "700", fontSize: 13 },
  coverRemove: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  titleInput: { fontSize: 24, fontWeight: "800", lineHeight: 30, color: Colors.text, paddingVertical: 4 },
  hint: { fontSize: 13, lineHeight: 19, color: Colors.textMuted },
  hintSmall: { flex: 1, fontSize: 12, lineHeight: 17, color: Colors.textMuted },
  bodyInput: {
    fontSize: 17,
    lineHeight: 26,
    color: Colors.text,
    minHeight: 220,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 12,
  },
  section: { gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border, paddingTop: 12 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  label: { fontSize: 14, fontWeight: "800", color: Colors.text },
  count: { fontSize: 12, color: Colors.textMuted },
  countOver: { color: Colors.error, fontWeight: "700" },
  summaryInput: {
    fontSize: 15,
    lineHeight: 21,
    color: Colors.text,
    minHeight: 70,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 10,
  },
  link: { fontSize: 13, fontWeight: "700", color: Colors.primary },
  communeButton: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  communeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: Colors.primary50,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  communeChipText: { color: Colors.primary, fontWeight: "700", fontSize: 14 },
  error: { color: Colors.error, fontSize: 14 },
  rules: { fontSize: 12, lineHeight: 18, color: Colors.textMuted },
  preview: { gap: 14 },
  pTitle: { fontSize: 26, fontWeight: "800", lineHeight: 32, color: Colors.text },
  pMeta: { fontSize: 13, color: Colors.textMuted, marginTop: -6 },
  pHeading: { fontSize: 20, fontWeight: "800", lineHeight: 26, color: Colors.text, marginTop: 8 },
  pParagraph: { fontSize: 17, lineHeight: 27, color: Colors.text },
  pList: { gap: 6 },
  pListItem: { flexDirection: "row", gap: 10, paddingLeft: 4 },
  pBullet: { fontSize: 17, lineHeight: 27, color: Colors.primary, fontWeight: "800" },
});
