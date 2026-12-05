// Données structurées schema.org (JSON-LD) lues par Google : événement pour un
// konbit, entreprise locale pour une fiche biznis, site et appli pour l'accueil.
// « < » est échappé pour qu'un texte d'utilisateur ne puisse pas fermer la balise.
export default function JsonLd({ data }: { data: object | object[] }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
