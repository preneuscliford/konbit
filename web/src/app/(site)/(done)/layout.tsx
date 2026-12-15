import DataNav from "@/components/done/DataNav";

// Pages de données (to dola, enflasyon, transfè, pouvwa acha) : leur propre
// menu, séparé de celui de Konbit.
export default function DoneLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DataNav />
      {children}
    </>
  );
}
