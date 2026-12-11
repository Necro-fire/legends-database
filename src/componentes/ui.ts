/* Estado de interface: gaveta, aviso rápido, tela atual, relógio e filtros lembrados */
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { assinar, pegar } from '../lib/dados';

export const useDados = () => useSyncExternalStore(assinar, pegar);

function criar<T>(inicial: T) {
  let valor = inicial;
  const ouvintes = new Set<() => void>();
  const assinarValor = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
  return {
    pegar: () => valor,
    definir: (v: T) => { valor = v; ouvintes.forEach(f => f()); },
    usar: () => useSyncExternalStore(assinarValor, () => valor),
  };
}

/* ---- gaveta: o botão "voltar" do Android a fecha ---- */
export const folha = criar<{ conteudo: ReactNode; travada: boolean; chave: number } | null>(null);
let contador = 0;

export function abrirFolha(conteudo: ReactNode, { travada = false } = {}) {
  if (!folha.pegar()) history.pushState({ folha: true }, '');
  folha.definir({ conteudo, travada, chave: ++contador });
}
export function fecharFolha() {
  if (!folha.pegar()) return;
  folha.definir(null);
  if (history.state?.folha) history.back();
}
addEventListener('popstate', () => { if (!history.state?.folha) folha.definir(null); });
addEventListener('keydown', e => { if (e.key === 'Escape') fecharFolha(); });

/* ---- aviso rápido ---- */
export const toast = criar({ texto: '', visivel: false });
let relogio: ReturnType<typeof setTimeout>;
export function avisar(texto: string) {
  toast.definir({ texto, visivel: true });
  clearTimeout(relogio);
  relogio = setTimeout(() => toast.definir({ texto, visivel: false }), 2600);
}

/* ---- tela atual, pelo endereço ---- */
const ouvirHash = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export const useHash = () => useSyncExternalStore(ouvirHash, () => location.hash.slice(1));

/* Redesenha de tempos em tempos para prazos e grupos não ficarem velhos */
export function useAgora(ms: number) {
  const [agora, setAgora] = useState(Date.now);
  useEffect(() => {
    const tique = () => { if (!document.hidden) setAgora(Date.now()); };
    const id = setInterval(tique, ms);
    document.addEventListener('visibilitychange', tique);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tique); };
  }, [ms]);
  return agora;
}

/* Filtro que continua escolhido ao trocar de tela */
const memoria = new Map<string, unknown>();
export function useLembrado<T>(chave: string, inicial: T) {
  const [valor, setValor] = useState<T>(() => memoria.has(chave) ? memoria.get(chave) as T : inicial);
  return [valor, (v: T) => { memoria.set(chave, v); setValor(v); }] as const;
}
