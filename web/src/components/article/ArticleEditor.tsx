"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { refreshFeed, refreshKonbit } from "@/app/actions/konbit";
import ArticleBlocks from "@/components/article/ArticleBlocks";
import { useAuth } from "@/components/auth/AuthProvider";
import { inputClass } from "@/components/auth/PasswordInput";
import { toast } from "@/components/Toaster";
import {
  ARTICLE_LIMITS as L,
  articleHref,
  readMinutes,
  slugify,
  type ArticleBlock,
  type ArticleImage,
} from "@/lib/article";
import {
  businessErrorMessage,
  removeFiles,
  uploadPhoto,
} from "@/lib/business-actions";
import {
  fetchArticle,
  fetchKonbitById,
  konbitErrorMessage,
  publishArticle,
  updateArticle,
} from "@/lib/konbit-actions";
import { mediaUrl } from "@/lib/storage";

// Éditeur d'article : un titre, une couverture, puis des blocs simples
// (paragraphe, sous-titre, liste, photo). Pas de couleurs ni de polices.
// Nouveau : /lanse/atik (brouillon gardé dans le navigateur) ;
// modification : /lanse/atik?modifye=<id du post>.

type EditBlock =
  | { key: string; type: "p" | "h2" | "ul"; text: string }
  | ({ key: string; type: "img"; caption: string } & ArticleImage);

type Draft = {
  title: string;
  cover: ArticleImage | null;
  blocks: EditBlock[];
  summary: string;
  summaryEdited: boolean;
  commune: string;
};

const DRAFT_KEY = "konbit-article-draft";
// Texte d'un post transformé en article (lien « Fè l tounen yon atik ? »).
export const FROM_POST_KEY = "konbit-article-from-post";

let counter = 0;
const newKey = () => `b${Date.now().toString(36)}${(counter++).toString(36)}`;

const emptyDraft = (): Draft => ({
  title: "",
  cover: null,
  blocks: [{ key: newKey(), type: "p", text: "" }],
  summary: "",
  summaryEdited: false,
  commune: "",
});

const hasContent = (d: Draft) =>
  !!d.title.trim() ||
  !!d.cover ||
  d.blocks.some((b) => (b.type === "img" ? true : b.text.trim()));

// Brouillon enregistré, complété par le texte d'un post s'il y en a un.
function initialDraft(): Draft {
  if (typeof window === "undefined") return emptyDraft();
  let draft = emptyDraft();
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) draft = JSON.parse(saved) as Draft;
  } catch {
    // Brouillon illisible : on repart de zéro.
  }
  try {
    const raw = sessionStorage.getItem(FROM_POST_KEY);
    sessionStorage.removeItem(FROM_POST_KEY);
    if (raw) {
      const post = JSON.parse(raw) as {
        body: string;
        commune: string;
        images: ArticleImage[];
      };
      const added: EditBlock[] = [
        ...(post.body.trim()
          ? [{ key: newKey(), type: "p" as const, text: post.body.trim() }]
          : []),
        ...post.images.map((img) => ({
          key: newKey(),
          type: "img" as const,
          caption: "",
          path: img.path,
          width: img.width,
          height: img.height,
        })),
      ];
      const kept = hasContent(draft)
        ? draft.blocks
        : draft.blocks.filter((b) => b.type === "img" || b.text.trim());
      draft = {
        ...draft,
        blocks: [...kept, ...added],
        commune: draft.commune || post.commune,
      };
    }
  } catch {
    // Rien à reprendre.
  }
  return draft;
}

// Texte collé ou paragraphe à découper → blocs :
// - ligne qui commence par « - », « • », « * » ou « 1. » : point de liste ;
// - ligne courte (80 caractères), sans ponctuation finale, en début de
//   paragraphe et suivie d'autre texte : sous-titre ;
// - le reste : paragraphes (une ligne vide les sépare).
const BULLET = /^\s*(?:[-•*–]|\d{1,2}[.)])\s+/;
const looksLikeHeading = (line: string) =>
  line.length <= 80 && !/[.!?:;,…»"')]$/.test(line) && !BULLET.test(line);

export function parseText(text: string): EditBlock[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: EditBlock[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flushPara = () => {
    if (para.length) out.push({ key: newKey(), type: "p", text: para.join("\n") });
    para = [];
  };
  const flushList = () => {
    if (list.length) out.push({ key: newKey(), type: "ul", text: list.join("\n") });
    list = [];
  };
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
    } else if (BULLET.test(line)) {
      flushPara();
      list.push(line.replace(BULLET, ""));
    } else {
      flushList();
      const more = lines.slice(i + 1).some((l) => l.trim());
      if (!para.length && more && looksLikeHeading(line))
        out.push({ key: newKey(), type: "h2", text: line });
      else para.push(line);
    }
  });
  flushPara();
  flushList();
  return out;
}

// Blocs de l'éditeur → blocs enregistrés (vides retirés, listes découpées).
function toBlocks(blocks: EditBlock[]): ArticleBlock[] {
  const out: ArticleBlock[] = [];
  for (const b of blocks) {
    if (b.type === "img") {
      const caption = b.caption.trim();
      out.push({
        type: "img",
        path: b.path,
        width: b.width,
        height: b.height,
        ...(caption ? { caption } : {}),
      });
    } else if (b.type === "ul") {
      const items = b.text
        .split("\n")
        .map((l) => l.replace(/^\s*[-•*]\s*/, "").trim())
        .filter(Boolean);
      if (items.length) out.push({ type: "ul", items });
    } else if (b.text.trim()) {
      out.push({ type: b.type, text: b.text.trim() });
    }
  }
  return out;
}

function fromBlocks(blocks: ArticleBlock[]): EditBlock[] {
  return blocks.map((b) =>
    b.type === "img"
      ? { key: newKey(), ...b, caption: b.caption ?? "" }
      : b.type === "ul"
        ? { key: newKey(), type: "ul", text: b.items.join("\n") }
        : { key: newKey(), type: b.type, text: b.text },
  );
}

// Résumé automatique : le début du premier paragraphe (280 caractères max).
function autoSummary(blocks: EditBlock[]): string {
  const first = blocks.find((b) => b.type === "p" && b.text.trim());
  const text = first && first.type === "p" ? first.text.replace(/\s+/g, " ").trim() : "";
  if (text.length <= 280) return text;
  const cut = text.slice(0, 277);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 200))}…`;
}

function problemOf(title: string, blocks: ArticleBlock[], summary: string): string | null {
  if (title.trim().length < 3) return "Bay atik la yon tit (omwen 3 karaktè).";
  if (!blocks.some((b) => b.type !== "img"))
    return "Ekri omwen yon paragraf.";
  let total = 0;
  let images = 0;
  for (const b of blocks) {
    if (b.type === "p") {
      if (b.text.length > L.paragraph)
        return `Yon paragraf pa ka depase ${L.paragraph} karaktè. Koupe l an de.`;
      total += b.text.length;
    } else if (b.type === "h2") {
      if (b.text.length > L.heading)
        return `Yon sou-tit pa ka depase ${L.heading} karaktè.`;
      total += b.text.length;
    } else if (b.type === "ul") {
      if (b.items.length > L.listItems)
        return `Yon lis pa ka gen plis pase ${L.listItems} liy.`;
      for (const i of b.items) {
        if (i.length > L.listItem)
          return `Yon liy nan lis la pa ka depase ${L.listItem} karaktè.`;
        total += i.length;
      }
    } else {
      images++;
      if ((b.caption ?? "").length > L.caption)
        return `Yon lejann pa ka depase ${L.caption} karaktè.`;
    }
  }
  if (total > L.totalText)
    return `Atik la twò long (${total}/${L.totalText} karaktè).`;
  if (images > L.images) return `${L.images} foto maksimòm nan tèks la.`;
  if (!summary.trim()) return "Ekri yon ti rezime pou fil la.";
  if (summary.length > 280) return "Rezime a pa ka depase 280 karaktè.";
  return null;
}

// Un éditeur neuf pour chaque article (nouveau ou ?modifye=<id>) : passer de
// l'un à l'autre ne mélange pas leurs contenus.
export default function ArticleEditor({
  communes,
}: {
  communes: { slug: string; name: string }[];
}) {
  const editParam = useSearchParams().get("modifye");
  const editId = editParam && /^\d+$/.test(editParam) ? Number(editParam) : null;
  return <Editor key={editId ?? "new"} communes={communes} editId={editId} />;
}

function Editor({
  communes,
  editId,
}: {
  communes: { slug: string; name: string }[];
  editId: number | null;
}) {
  const router = useRouter();
  const { ready, userId, canPost } = useAuth();

  const [draft, setDraft] = useState<Draft>(() =>
    editId ? emptyDraft() : initialDraft(),
  );
  const [loaded, setLoaded] = useState(!editId);
  const [editSlug, setEditSlug] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Photos envoyées pendant cette visite (effacées tout de suite si on les
  // retire) et photos de la version publiée retirées (effacées après
  // l'enregistrement).
  const uploaded = useRef(new Set<string>());
  const [removedSaved, setRemovedSaved] = useState<string[]>([]);

  const { title, cover, blocks, commune } = draft;
  const summary = draft.summaryEdited ? draft.summary : autoSummary(blocks);
  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  useEffect(() => {
    if (ready && !canPost)
      router.replace(
        `/konekte?next=${encodeURIComponent(editId ? `/lanse/atik?modifye=${editId}` : "/lanse/atik")}`,
      );
  }, [ready, canPost, router, editId]);

  // Modification : l'article publié, lu avec la session de l'auteur.
  useEffect(() => {
    if (!editId || !ready || !userId) return;
    let cancelled = false;
    Promise.all([fetchArticle(editId), fetchKonbitById(editId)])
      .then(([a, k]) => {
        if (cancelled) return;
        if (!a || !k || k.author_id !== userId) {
          setError("Ou pa ka modifye atik sa a.");
          return;
        }
        setDraft({
          title: a.title,
          cover: a.cover,
          blocks: fromBlocks(a.blocks),
          summary: k.body,
          summaryEdited: true,
          commune: k.commune_slug,
        });
        setEditSlug(a.slug);
        setError(null);
        setLoaded(true);
      })
      .catch((e) => !cancelled && setError(konbitErrorMessage(e)));
    return () => {
      cancelled = true;
    };
  }, [editId, ready, userId]);

  // Brouillon gardé dans le navigateur (nouvel article seulement).
  useEffect(() => {
    if (editId) return;
    const t = setTimeout(() => {
      try {
        if (hasContent(draft)) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        else localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Stockage plein ou bloqué : tant pis pour le brouillon.
      }
    }, 600);
    return () => clearTimeout(t);
  }, [draft, editId]);

  function setBlock(key: string, patch: Partial<EditBlock>) {
    setDraft((d) => ({
      ...d,
      blocks: d.blocks.map((b) => (b.key === key ? ({ ...b, ...patch } as EditBlock) : b)),
    }));
  }

  function moveBlock(key: string, dir: -1 | 1) {
    setDraft((d) => {
      const i = d.blocks.findIndex((b) => b.key === key);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= d.blocks.length) return d;
      const list = [...d.blocks];
      [list[i], list[j]] = [list[j], list[i]];
      return { ...d, blocks: list };
    });
  }

  function forgetImage(path: string) {
    if (uploaded.current.has(path)) {
      uploaded.current.delete(path);
      void removeFiles([path]);
    } else if (editId) {
      setRemovedSaved((list) => [...list, path]);
    }
  }

  function removeBlock(key: string) {
    const b = blocks.find((x) => x.key === key);
    if (b?.type === "img") forgetImage(b.path);
    update({ blocks: blocks.filter((x) => x.key !== key) });
  }

  // Remplace un bloc par plusieurs (texte collé, « Separe »).
  function replaceBlock(key: string, list: EditBlock[]) {
    setDraft((d) => ({
      ...d,
      blocks: d.blocks.flatMap((b) => (b.key === key ? list : [b])),
    }));
  }

  // Paragraphe ↔ sous-titre ↔ liste, en gardant le texte.
  function changeType(key: string, type: "p" | "h2" | "ul") {
    setDraft((d) => ({
      ...d,
      blocks: d.blocks.map((b) =>
        b.key !== key || b.type === "img"
          ? b
          : { ...b, type, text: type === "h2" ? b.text.replace(/\s*\n\s*/g, " ").slice(0, L.heading) : b.text },
      ),
    }));
  }

  // Texte de plusieurs lignes collé dans un bloc vide : découpé en blocs.
  function onPaste(b: EditBlock, e: React.ClipboardEvent) {
    if (b.type === "img" || b.type === "ul" || b.text.trim()) return;
    const text = e.clipboardData.getData("text/plain");
    if (!text.includes("\n")) return;
    const parsed = parseText(text);
    if (parsed.length < 2) return;
    e.preventDefault();
    replaceBlock(b.key, parsed);
  }

  function addBlock(type: "p" | "h2" | "ul") {
    update({ blocks: [...blocks, { key: newKey(), type, text: "" }] });
  }

  async function upload(file: File, target: "cover" | "block") {
    if (!userId) return;
    setUploading(target);
    setError(null);
    try {
      const photo = await uploadPhoto(userId, file, "konbit");
      uploaded.current.add(photo.path);
      const img = { path: photo.path, width: photo.width, height: photo.height };
      if (target === "cover") {
        if (cover) forgetImage(cover.path);
        update({ cover: img });
      } else {
        setDraft((d) => ({
          ...d,
          blocks: [...d.blocks, { key: newKey(), type: "img", caption: "", ...img }],
        }));
      }
    } catch (e) {
      setError(businessErrorMessage(e));
    } finally {
      setUploading(null);
    }
  }

  const finalBlocks = toBlocks(blocks);
  const imageCount = blocks.filter((b) => b.type === "img").length;
  const words = finalBlocks
    .flatMap((b) => (b.type === "ul" ? b.items : b.type === "img" ? [] : [b.text]))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;

  async function save() {
    const problem = problemOf(title, finalBlocks, summary);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    try {
      const input = { title: title.trim(), cover, blocks: finalBlocks };
      if (editId && editSlug) {
        await updateArticle(editId, input);
        if (removedSaved.length) await removeFiles(removedSaved);
        await refreshKonbit(editId);
        await refreshFeed();
        // Photos maintenant publiées : plus « à effacer si on abandonne ».
        uploaded.current.clear();
        setRemovedSaved([]);
        toast("Atik la anrejistre.");
        router.push(articleHref(editId, editSlug));
      } else {
        const slug = slugify(title);
        const id = await publishArticle({
          ...input,
          slug,
          summary: summary.trim(),
          commune_slug: commune || "national",
        });
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {
          // Rien.
        }
        // Next garde l'état de la page quand on navigue : on la vide pour
        // qu'en revenant, l'article publié ne réapparaisse pas en brouillon
        // (et que « Efase brouyon an » ne touche pas à ses photos).
        uploaded.current.clear();
        setDraft(emptyDraft());
        await refreshFeed();
        toast("Atik ou pibliye.");
        router.push(articleHref(id, slug));
      }
    } catch (e) {
      setError(konbitErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function discard() {
    if (!window.confirm("Efase brouyon an? Tout sa w ekri ap pèdi.")) return;
    for (const path of uploaded.current) void removeFiles([path]);
    uploaded.current.clear();
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Rien.
    }
    setDraft(emptyDraft());
  }

  if (!ready || !canPost || (!loaded && !error)) {
    return (
      <div className="mx-auto my-16 h-8 w-8 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
    );
  }
  if (!loaded && error) {
    return <p className="m-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>;
  }

  const label = "mb-1.5 block text-sm font-semibold text-stone-700";
  const tool =
    "flex h-8 w-8 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-30";
  const addButton =
    "rounded-full border border-stone-300 px-3.5 py-2 text-sm font-bold text-stone-700 hover:border-brand hover:text-brand disabled:opacity-40";

  return (
    <div className="px-4 py-4">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex rounded-full bg-stone-100 p-1 text-sm font-bold">
          <button
            type="button"
            onClick={() => setPreview(false)}
            className={`rounded-full px-4 py-1.5 ${!preview ? "bg-surface text-stone-900 shadow-sm" : "text-stone-500"}`}
          >
            Ekri
          </button>
          <button
            type="button"
            onClick={() => setPreview(true)}
            className={`rounded-full px-4 py-1.5 ${preview ? "bg-surface text-stone-900 shadow-sm" : "text-stone-500"}`}
          >
            Apèsi
          </button>
        </div>
        <span className="ml-auto text-xs text-stone-500">
          {words} mo · {readMinutes(words)} min lekti
        </span>
      </div>

      {preview ? (
        <div className="pb-6">
          {cover && (
            <Image
              src={mediaUrl(cover.path)}
              alt=""
              width={cover.width}
              height={cover.height}
              sizes="600px"
              className="mb-5 aspect-[16/9] w-full rounded-2xl object-cover"
            />
          )}
          <h1 className="mb-6 text-[28px] font-extrabold leading-tight text-stone-900">
            {title || "Tit atik la"}
          </h1>
          {finalBlocks.length ? (
            <ArticleBlocks blocks={finalBlocks} />
          ) : (
            <p className="text-stone-500">Pa gen tèks ankò.</p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Couverture */}
          {cover ? (
            <div className="relative overflow-hidden rounded-2xl border border-stone-200">
              <Image
                src={mediaUrl(cover.path)}
                alt=""
                width={cover.width}
                height={cover.height}
                sizes="600px"
                className="aspect-[16/9] w-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  forgetImage(cover.path);
                  update({ cover: null });
                }}
                className="absolute right-2 top-2 rounded-full bg-black/70 px-3 py-1 text-sm font-semibold text-white"
              >
                Retire
              </button>
            </div>
          ) : (
            <label
              className={`flex aspect-[16/6] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-300 text-sm font-semibold text-stone-500 hover:border-brand hover:text-brand ${uploading === "cover" ? "animate-pulse" : ""}`}
            >
              {uploading === "cover" ? "…" : "+ Foto kouvèti (pa obligatwa)"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={!!uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file, "cover");
                  e.target.value = "";
                }}
              />
            </label>
          )}

          <textarea
            value={title}
            maxLength={L.title}
            rows={2}
            onChange={(e) => update({ title: e.target.value.replace(/\n/g, " ") })}
            placeholder="Tit atik la"
            aria-label="Tit atik la"
            className="field-sizing-content w-full resize-none bg-transparent text-[26px] font-extrabold leading-tight text-stone-900 outline-none placeholder:text-stone-300"
          />

          {/* Blocs */}
          <div className="space-y-3">
            {blocks.map((b, i) => (
              <div key={b.key} className="group relative rounded-2xl border border-transparent p-1 focus-within:border-stone-200 hover:border-stone-200">
                <div className="mb-1 flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-stone-400">
                  {b.type === "img" ? (
                    <span className="mr-auto pl-2">Foto</span>
                  ) : (
                    <span className="mr-auto flex flex-wrap items-center gap-1">
                      {(["p", "h2", "ul"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => changeType(b.key, t)}
                          aria-pressed={b.type === t}
                          className={`rounded-full px-2.5 py-1 ${b.type === t ? "bg-blue-50 text-brand" : "hover:bg-stone-100 hover:text-stone-700"}`}
                        >
                          {t === "p" ? "Paragraf" : t === "h2" ? "Sou-tit" : "Lis"}
                        </button>
                      ))}
                      {/* Seulement s'il y a vraiment quelque chose à découper. */}
                      {b.type === "p" && b.text.trim().includes("\n") && parseText(b.text).length > 1 && (
                        <button
                          type="button"
                          title="Separe paragraf la an sou-tit, paragraf ak lis"
                          onClick={() => replaceBlock(b.key, parseText(b.text))}
                          className="rounded-full px-2.5 py-1 text-brand hover:bg-blue-50"
                        >
                          Separe
                        </button>
                      )}
                      {b.type === "ul" && b.text.trim().includes("\n") && (
                        <button
                          type="button"
                          title="Premye liy lis la vin yon sou-tit"
                          onClick={() => {
                            const [first, ...rest] = b.text.trim().split("\n");
                            replaceBlock(b.key, [
                              { key: newKey(), type: "h2", text: first.trim().slice(0, L.heading) },
                              { ...b, text: rest.join("\n") },
                            ]);
                          }}
                          className="rounded-full px-2.5 py-1 text-brand hover:bg-blue-50"
                        >
                          1ye liy → sou-tit
                        </button>
                      )}
                    </span>
                  )}
                  <button type="button" className={tool} disabled={i === 0} onClick={() => moveBlock(b.key, -1)} aria-label="Monte">↑</button>
                  <button type="button" className={tool} disabled={i === blocks.length - 1} onClick={() => moveBlock(b.key, 1)} aria-label="Desann">↓</button>
                  <button type="button" className={tool} onClick={() => removeBlock(b.key)} aria-label="Retire blòk la">×</button>
                </div>
                {b.type === "img" ? (
                  <div>
                    <Image
                      src={mediaUrl(b.path)}
                      alt=""
                      width={b.width}
                      height={b.height}
                      sizes="600px"
                      className="w-full rounded-xl"
                    />
                    <input
                      value={b.caption}
                      maxLength={L.caption}
                      onChange={(e) => setBlock(b.key, { caption: e.target.value })}
                      placeholder="Lejann (pa obligatwa)"
                      className="mt-2 w-full bg-transparent px-2 text-center text-sm text-stone-600 outline-none placeholder:text-stone-400"
                    />
                  </div>
                ) : b.type === "h2" ? (
                  <input
                    value={b.text}
                    maxLength={L.heading}
                    onChange={(e) => setBlock(b.key, { text: e.target.value })}
                    onPaste={(e) => onPaste(b, e)}
                    placeholder="Sou-tit"
                    className="w-full bg-transparent px-2 text-[21px] font-extrabold text-stone-900 outline-none placeholder:text-stone-300"
                  />
                ) : (
                  <textarea
                    value={b.text}
                    maxLength={b.type === "p" ? L.paragraph : L.listItems * (L.listItem + 1)}
                    rows={b.type === "p" ? 4 : 3}
                    onChange={(e) => setBlock(b.key, { text: e.target.value })}
                    onPaste={(e) => onPaste(b, e)}
                    placeholder={b.type === "p" ? "Ekri isit la…" : "Premye pwen\nDezyèm pwen"}
                    className="field-sizing-content min-h-24 w-full resize-y bg-transparent px-2 text-[17px] leading-relaxed text-stone-900 outline-none placeholder:text-stone-300"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-stone-200 pt-4">
            <button type="button" className={addButton} onClick={() => addBlock("p")}>+ Paragraf</button>
            <button type="button" className={addButton} onClick={() => addBlock("h2")}>+ Sou-tit</button>
            <button type="button" className={addButton} onClick={() => addBlock("ul")}>+ Lis</button>
            <label
              className={`${addButton} cursor-pointer ${imageCount >= L.images || uploading ? "pointer-events-none opacity-40" : ""} ${uploading === "block" ? "animate-pulse" : ""}`}
            >
              {uploading === "block" ? "…" : `+ Foto (${imageCount}/${L.images})`}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={imageCount >= L.images || !!uploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file, "block");
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {/* Résumé affiché dans le fil (et seul texte visible dans l'app). */}
          <label className="block">
            <span className={label}>Rezime pou fil la</span>
            <textarea
              value={summary}
              maxLength={280}
              rows={3}
              disabled={!!editId}
              onChange={(e) => update({ summary: e.target.value, summaryEdited: true })}
              placeholder="Li fèt otomatikman ak kòmansman tèks la."
              className={`${inputClass} resize-none disabled:opacity-60`}
            />
            <span className="mt-1 flex justify-between text-xs text-stone-500">
              <span>
                {editId
                  ? "Rezime a pa ka chanje apre piblikasyon."
                  : draft.summaryEdited
                    ? <button type="button" className="font-semibold text-brand hover:underline" onClick={() => update({ summaryEdited: false })}>Reprann rezime otomatik la</button>
                    : "Ou ka chanje l si w vle."}
              </span>
              <span>{summary.length}/280</span>
            </span>
          </label>

          {!editId && (
            <label className="block">
              <span className={label}>Komin (pa obligatwa)</span>
              <select
                value={commune}
                onChange={(e) => update({ commune: e.target.value })}
                className={inputClass}
              >
                <option value="">Tout peyi a</option>
                {communes
                  .filter((c) => c.slug !== "national")
                  .map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
          )}

          <p className="rounded-2xl bg-stone-50 px-4 py-3 text-[13px] leading-relaxed text-stone-600">
            Pa mete foto figi moun san yo dakò, ni adrès lakay moun, ni kote ki
            sansib. Pa akize pèsonn san prèv. Atik yo ka siyale tankou tout pòs.
          </p>
        </div>
      )}

      {error && (
        <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="mt-5 flex items-center gap-3">
        {!editId && hasContent(draft) && (
          <button
            type="button"
            onClick={discard}
            className="rounded-full px-4 py-2.5 text-sm font-semibold text-stone-500 hover:bg-stone-100"
          >
            Efase brouyon an
          </button>
        )}
        <button
          type="button"
          onClick={() => void save()}
          disabled={busy || !!uploading}
          className="ml-auto rounded-full bg-brand px-6 py-3 font-bold text-white hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "…" : editId ? "Anrejistre" : "Pibliye atik la"}
        </button>
      </div>
      {!editId && (
        <p className="mt-2 text-right text-xs text-stone-500">
          Brouyon an anrejistre otomatikman sou aparèy sa a.
        </p>
      )}
    </div>
  );
}
