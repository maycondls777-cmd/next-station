import Link from "next/link";
import { PageHero, Panel } from "@/components/page-shell";

export default function NotFound() {
  return (
    <>
      <PageHero width="max-w-5xl" title="Página não encontrada" sub="Essa linha ou página não existe no Nextsampa." />
      <Panel width="max-w-5xl">
        <Link href="/" className="text-sm font-medium text-brand-2 underline-offset-2 hover:underline">
          Voltar para o início
        </Link>
      </Panel>
    </>
  );
}
