/* Cópia de segurança em arquivo (pedido do dono em 14/12/2026, para não perder as marcas ao apagar o app).
   O arquivo guarda só o que é do dono (ver copia.ts). Restaurar junta o arquivo com o que já está no aparelho:
   nunca troca nem apaga, para nada sumir por engano. */
import { aplicar, copiaDeObjeto, doAparelho, unir, type Copia } from './copia';

const APP = 'pit-wall-legends';

export const montarBackup = () => ({ app: APP, versao: 2, exportadoEm: new Date().toISOString(), copia: doAparelho() });

/* Lê um backup novo (versão 2) ou antigo (versão 1, que guardava o banco todo) e devolve só a parte do dono */
export function lerBackup(texto: string): Copia {
  let o: any;
  try { o = JSON.parse(texto); } catch { throw new Error('O arquivo não é um backup válido.'); }
  if (!o || typeof o !== 'object' || o.app !== APP) throw new Error('Este arquivo não é um backup do Legends Database.');
  if (o.copia && typeof o.copia === 'object') return copiaDeObjeto(o.copia);
  if (Array.isArray(o.config)) {
    const por = (id: string) => o.config.find((c: any) => c?.id === id);
    return copiaDeObjeto({ interesses: por('interesses'), enviados: por('avisos')?.enviados, musica: por('musica'), historico: [] });
  }
  throw new Error('Não achei as suas marcas neste arquivo.');
}

const contar = (c: Copia) => Object.values(c.interesses).reduce((s, l) => s + l.length, 0) + c.historico.length;

/* Junta o backup com o aparelho. Devolve quantas marcas e eventos antigos foram acrescentados. */
export async function restaurarBackup(texto: string) {
  const arquivo = lerBackup(texto), antes = doAparelho();
  await aplicar(unir(antes, arquivo));
  return { acrescentados: contar(doAparelho()) - contar(antes), noArquivo: contar(arquivo) };
}
