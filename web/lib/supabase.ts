import "server-only";

// Leitura pública do Supabase pela API REST. Só usa a chave publicável:
// todas as tabelas e funções da vertente Live são de leitura pública (RLS).

function config() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Defina SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY (veja web/.env.example).");
  }
  return { url: url.replace(/\/+$/, ""), key };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const { url, key } = config();
  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, "content-type": "application/json", ...init?.headers },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error(`Supabase ${path.split("?")[0]} respondeu HTTP ${response.status}: ${await response.text()}`);
  }
  // Funções que não devolvem nada (returns void) respondem sem corpo.
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** GET em uma tabela ou view, com a query do PostgREST. */
export function select<T>(path: string): Promise<T> {
  return request<T>(path);
}

/** Chama uma função do banco (POST /rpc/<fn>). */
export function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  return request<T>(`rpc/${fn}`, { method: "POST", body: JSON.stringify(args) });
}

/** URL e chave publicável para o navegador (avaliações). Não são segredo. */
export function publicSupabase(): { url: string; key: string } {
  return config();
}
