// Um aviso flutuante por vez (avaliação, apoio): quem chega depois espera.

let holder: string | null = null;

/** Tenta ocupar o espaço; true se conseguiu (ou se já era seu). */
export function claimSlot(name: string): boolean {
  if (holder && holder !== name) return false;
  holder = name;
  return true;
}

export function releaseSlot(name: string) {
  if (holder === name) holder = null;
}

/** Só para testes. */
export function resetSlot() {
  holder = null;
}
