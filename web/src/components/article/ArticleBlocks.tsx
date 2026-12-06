import Image from "next/image";
import type { ArticleBlock } from "@/lib/article";
import { mediaUrl } from "@/lib/storage";

// Corps de l'article. Tout est affiché comme du texte (jamais comme du HTML) :
// rien de ce qu'écrit l'auteur ne peut s'exécuter dans la page.
export default function ArticleBlocks({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <div className="space-y-5 text-[18px] leading-[1.75] text-stone-800">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "h2":
            return (
              <h2
                key={i}
                className="pt-3 text-[22px] font-extrabold leading-snug text-stone-900"
              >
                {b.text}
              </h2>
            );
          case "p":
            return (
              <p key={i} className="whitespace-pre-line break-words">
                {b.text}
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-brand">
                {b.items.map((item, j) => (
                  <li key={j} className="break-words pl-1">
                    {item}
                  </li>
                ))}
              </ul>
            );
          case "img":
            return (
              <figure key={i} className="-mx-4 sm:mx-0">
                <Image
                  src={mediaUrl(b.path)}
                  alt={b.caption ?? ""}
                  width={b.width}
                  height={b.height}
                  sizes="(max-width: 640px) 100vw, 600px"
                  loading="lazy"
                  className="w-full sm:rounded-2xl"
                />
                {b.caption && (
                  <figcaption className="mt-2 px-4 text-center text-sm text-stone-500 sm:px-0">
                    {b.caption}
                  </figcaption>
                )}
              </figure>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
