import { pegar } from './dados';
import { LOJAS, normalizar } from './modelos';
import type { Banco } from './tipos';

const APP = 'pit-wall-legends';

export const montarBackup = () => ({ app: APP, versao: 1, exportadoEm: new Date().toISOString(), ...pegar() });

/* Confere o arquivo inteiro antes de mexer em qualquer coisa */
export function lerBackup(texto: string) {
  let bruto: any;
  try { bruto = JSON.parse(texto); } catch { throw new Error('O arquivo não é um JSON válido.'); }
  if (bruto?.app !== APP) throw new Error('Esse arquivo não é um backup do Legends Database.');
  if (bruto.versao !== 1) throw new Error('Backup de uma versão diferente do app.');
  let ignorados = 0;
  const novo = {} as Record<string, unknown[]>;
  for (const loja of LOJAS) {
    if (!Array.isArray(bruto[loja])) throw new Error(`Backup incompleto: falta "${loja}".`);
    novo[loja] = bruto[loja].map((x: unknown) => normalizar(loja, x)).filter(Boolean);
    ignorados += bruto[loja].length - novo[loja].length;
  }
  return { novo: novo as unknown as Banco, ignorados };
}

export const contagem = (d: Banco) =>
  `${d.eventos.length} eventos, ${d.carros.length} carros, ${d.noticias.length} notícias, ${d.metas.length} metas e ${d.lembretes.length} lembretes`;
