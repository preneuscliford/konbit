// Mention obligatoire sous chaque prévision par ville : ce n'est pas l'UHM,
// c'est un modèle (Visual Crossing, licence gratuite avec attribution).
export default function ModelNote({ fetchedAt, className = "" }: { fetchedAt?: string; className?: string }) {
  return (
    <p className={`text-sm leading-relaxed text-stone-500 ${className}`}>
      <strong className="font-semibold text-stone-700">Previzyon modèl</strong>, se pa yon previzyon ofisyèl UHM. Done :{" "}
      <a href="https://www.visualcrossing.com/" className="text-brand hover:underline" rel="noopener">
        Visual Crossing
      </a>
      , atravè{" "}
      <a href="https://haitiscope.com" className="text-brand hover:underline">
        HaitiScope
      </a>
      {fetchedAt && (
        <>
          {" "}
          · relve{" "}
          {new Intl.DateTimeFormat("fr-HT", {
            timeZone: "America/Port-au-Prince",
            hour: "2-digit",
            minute: "2-digit",
          }).format(new Date(fetchedAt))}{" "}
          (lè Ayiti)
        </>
      )}
      .
    </p>
  );
}
