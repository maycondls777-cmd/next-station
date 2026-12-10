import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 py-20">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="text-ink-2">Essa linha ou página não existe no Next Station.</p>
      <Link href="/" className="text-sm text-ink-2 underline hover:text-ink">
        Ver todas as linhas
      </Link>
    </div>
  );
}
