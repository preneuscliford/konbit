import React, { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react-native";
import Colors from "@/constants/Colors";
import ImageViewer from "@/components/ui/ImageViewer";
import { Text } from "@/components/ui/Text";
import { fetchArticle, readMinutes, wasEdited, type ArticleBlock, type ArticleMeta } from "@/lib/articles";
import { useI18n } from "@/lib/i18n";
import { mediaUrl } from "@/lib/konbits";
import { formatKonbitDate } from "@/lib/konbitTime";

// Articles (textes longs écrits depuis le site) : la carte du fil et la
// lecture complète en haut de la page du post. Tout est affiché comme du
// texte : rien de ce qu'écrit l'auteur ne peut s'exécuter.

// Carte du fil : couverture, « Atik · 3 min », titre, résumé, « Li plis ».
export function ArticlePreview({
  article,
  summary,
  onPress,
}: {
  article: ArticleMeta;
  summary: string;
  onPress: () => void;
}) {
  const { t } = useI18n();
  return (
    <Pressable onPress={onPress} style={styles.preview} android_ripple={{ color: Colors.ripple }}>
      {article.cover && (
        <Image
          source={{ uri: mediaUrl(article.cover.path) }}
          style={styles.previewCover}
          contentFit="cover"
          cachePolicy="disk"
          transition={150}
        />
      )}
      <View style={styles.previewText}>
        <Text style={styles.kicker}>
          {t("App.article.kicker", { minutes: readMinutes(article.word_count) })}
        </Text>
        <Text style={styles.previewTitle}>{article.title}</Text>
        <Text style={styles.previewSummary} numberOfLines={3}>
          {summary}
        </Text>
        <View style={styles.readMore}>
          <Text style={styles.readMoreText}>{t("App.article.readMore")}</Text>
          <ChevronRight size={15} color={Colors.primary} />
        </View>
      </View>
    </Pressable>
  );
}

// Lecture : couverture, titre, date et temps de lecture, puis les blocs.
export function ArticleReader({ konbitId, meta }: { konbitId: number; meta: ArticleMeta }) {
  const { t, language } = useI18n();
  const article = useQuery({ queryKey: ["article", konbitId], queryFn: () => fetchArticle(konbitId) });
  const blocks = article.data?.blocks ?? [];
  const current = article.data ?? meta;
  // Photos du texte en plein écran, avec balayage entre elles.
  const photos = blocks.filter((b): b is Extract<ArticleBlock, { type: "img" }> => b.type === "img");
  const [viewer, setViewer] = useState<number | null>(null);

  return (
    <View style={styles.reader}>
      {current.cover && (
        <Image
          source={{ uri: mediaUrl(current.cover.path) }}
          style={[styles.cover, { aspectRatio: 16 / 9 }]}
          contentFit="cover"
          cachePolicy="disk"
          transition={150}
        />
      )}
      <View style={styles.readerBody}>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.meta}>
          {formatKonbitDate(current.created_at, language, false)} ·{" "}
          {t("App.article.minutes", { minutes: readMinutes(current.word_count) })}
          {wasEdited(current) ? ` · ${t("App.article.edited", { date: formatKonbitDate(current.updated_at, language, false) })}` : ""}
        </Text>

        {article.isLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginVertical: 24 }} />
        ) : article.isError ? (
          <Text style={styles.paragraph}>{t("App.loadError")}</Text>
        ) : (
          blocks.map((b, i) => {
            switch (b.type) {
              case "h2":
                return (
                  <Text key={i} style={styles.heading} accessibilityRole="header">
                    {b.text}
                  </Text>
                );
              case "p":
                return (
                  <Text key={i} style={styles.paragraph} selectable>
                    {b.text}
                  </Text>
                );
              case "ul":
                return (
                  <View key={i} style={styles.list}>
                    {b.items.map((item, j) => (
                      <View key={j} style={styles.listItem}>
                        <Text style={styles.bullet}>•</Text>
                        <Text style={[styles.paragraph, { flex: 1 }]} selectable>
                          {item}
                        </Text>
                      </View>
                    ))}
                  </View>
                );
              case "img": {
                const index = photos.indexOf(b);
                return (
                  <View key={i} style={styles.figure}>
                    <Pressable onPress={() => setViewer(index)} accessibilityRole="imagebutton">
                      <Image
                        source={{ uri: mediaUrl(b.path) }}
                        style={[styles.image, { aspectRatio: b.width / b.height }]}
                        contentFit="cover"
                        cachePolicy="disk"
                        transition={150}
                      />
                    </Pressable>
                    {b.caption ? <Text style={styles.caption}>{b.caption}</Text> : null}
                  </View>
                );
              }
              default:
                return null;
            }
          })
        )}
      </View>
      {viewer !== null && (
        <ImageViewer uris={photos.map((p) => mediaUrl(p.path))} start={viewer} onClose={() => setViewer(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: {
    marginTop: 4,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: Colors.surface,
  },
  previewCover: { width: "100%", aspectRatio: 16 / 9, backgroundColor: Colors.surfaceMuted },
  previewText: { padding: 12, gap: 4 },
  kicker: { fontSize: 11, fontWeight: "800", color: Colors.primary, textTransform: "uppercase", letterSpacing: 0.5 },
  previewTitle: { fontSize: 17, fontWeight: "800", lineHeight: 23, color: Colors.text },
  previewSummary: { fontSize: 14, lineHeight: 20, color: Colors.textLight },
  readMore: { flexDirection: "row", alignItems: "center", gap: 2, marginTop: 4 },
  readMoreText: { fontSize: 14, fontWeight: "800", color: Colors.primary },
  reader: {
    backgroundColor: Colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  cover: { width: "100%", backgroundColor: Colors.surfaceMuted },
  readerBody: { padding: 16, paddingBottom: 24, gap: 14 },
  title: { fontSize: 26, fontWeight: "800", lineHeight: 32, color: Colors.text },
  meta: { fontSize: 13, color: Colors.textMuted, marginTop: -6 },
  heading: { fontSize: 20, fontWeight: "800", lineHeight: 26, color: Colors.text, marginTop: 8 },
  paragraph: { fontSize: 17, lineHeight: 27, color: Colors.text },
  list: { gap: 6 },
  listItem: { flexDirection: "row", gap: 10, paddingLeft: 4 },
  bullet: { fontSize: 17, lineHeight: 27, color: Colors.primary, fontWeight: "800" },
  figure: { gap: 6, marginHorizontal: -16 },
  image: { width: "100%", backgroundColor: Colors.surfaceMuted },
  caption: { fontSize: 13, color: Colors.textMuted, textAlign: "center", paddingHorizontal: 16 },
});
