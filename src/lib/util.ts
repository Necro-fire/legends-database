export const H = 36e5;
export const D = 24 * H;

export const novoId = (): string => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

/* Datas são guardadas como texto no horário local: "2026-12-11" ou "2026-12-11T18:00" */
export const lerData = (s: string): Date | null => {
  if (!s) return null;
  const d = new Date(s.length === 10 ? s + 'T00:00' : s);
  return Number.isNaN(d.getTime()) ? null : d;
};
/* Para registros já validados, em que a data sempre existe */
export const data = (s: string): Date => lerData(s) ?? new Date(NaN);

export const paraCampo = (d: Date, comHora = true) => {
  const p = (n: number) => String(n).padStart(2, '0');
  const dia = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return comHora ? `${dia}T${p(d.getHours())}:${p(d.getMinutes())}` : dia;
};
export const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const diasEntre = (a: Date, b: Date) => Math.round((inicioDoDia(b).getTime() - inicioDoDia(a).getTime()) / D);

export const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('pt-BR', o).replace('.', '');
export const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export const restante = (ms: number) => {
  ms = Math.max(0, ms);
  const d = Math.floor(ms / D), h = Math.floor(ms % D / H), m = Math.floor(ms % H / 6e4);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}min` : `${m}min`;
};

export const haQuanto = (d: Date) => {
  const ms = Date.now() - d.getTime();
  if (ms < 0) return fmt(d, { day: 'numeric', month: 'short' });
  if (ms < H) return `há ${Math.max(1, Math.floor(ms / 6e4))} min`;
  if (ms < D) return `há ${Math.floor(ms / H)} h`;
  if (ms < 30 * D) return `há ${Math.floor(ms / D)} d`;
  return fmt(d, { day: 'numeric', month: 'short', year: 'numeric' });
};

/* Fotos das fontes ficam no servidor de origem; só estes endereços são aceitos */
export const SERVIDORES_DE_FOTOS = ['static.wikia.nocookie.net', 'asphalt9.assets.gameloft.com'];
export const fotoSegura = (s: unknown): string =>
  typeof s === 'string' && SERVIDORES_DE_FOTOS.some(h => s.startsWith(`https://${h}/`)) ? s : '';
/* A imagem que o dono enviou vale mais que a da fonte */
export const fotoDe = (x: { imagem?: string; foto?: string }) => imagemSegura(x.imagem) || fotoSegura(x.foto);

/* Imagem do dono: só aceita embutida, nunca endereço externo */
export const imagemSegura = (s: unknown): string =>
  typeof s === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '';
export const urlSegura = (s: string): string => {
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
  } catch { return ''; }
};

export const semente = (id: string) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
export const mensagem = (f: unknown) => f instanceof Error ? f.message : 'Algo deu errado.';

/* Carros que o texto de um evento cita, na ordem em que aparecem. Mesma regra do coletor (atualizar.mjs):
   um nome que só é pedaço de outro maior não conta ("Ferrari F80" dentro de "Ferrari F80 Spider"). */
const chave = (s: string) => `-${s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-`;
export function carrosCitados<T extends { nome: string }>(texto: string, carros: T[]): T[] {
  const t = chave(texto);
  const achados = carros.map(c => ({ c, i: t.indexOf(chave(c.nome)), n: chave(c.nome).length })).filter(x => x.n > 2 && x.i >= 0);
  return achados.filter(x => !achados.some(y => y.n > x.n && y.i <= x.i && y.i + y.n >= x.i + x.n))
    .sort((a, b) => a.i - b.i).map(x => x.c);
}
