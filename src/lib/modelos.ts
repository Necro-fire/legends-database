import { lerData, imagemSegura, fotoSegura, urlSegura, novoId } from './util';
import type { Banco, Loja } from './tipos';

export const TIPOS = {
  gp: ['Grand Prix', '#ff2d55'],
  hunt: ['Car Hunt', '#29c6ff'],
  spot: ['Spotlight', '#ffd21f'],
  star: ['Starway', '#b026ff'],
  club: ['Clube', '#2ee6a6'],
  esp: ['Especial', '#ff8a3d'],
  tle: ['Tempo limitado', '#9d8cff'],
  sem: ['Semanal', '#ff5ec8'],
} as const;
export const TIPOS_META = { ...TIPOS, outro: ['Outro', '#9aa6c8'] } as const;
export const CATEGORIAS = { Atualizações: '#b026ff', Eventos: '#ffd21f', Carros: '#d6204a', Comunidade: '#29c6ff', Guias: '#2ee6a6' } as const;
export const CLASSES = { D: '#9aa6c8', C: '#2ee6a6', B: '#29c6ff', A: '#ffd21f', S: '#ff2d55', '?': '#9aa6c8' } as const;

export const LOJAS: Loja[] = ['eventos', 'carros', 'noticias', 'metas', 'lembretes', 'config'];

type Bruto = Record<string, any>;

const texto = (v: unknown) => String(v ?? '').trim();
/* Texto digitado segue o costume brasileiro: "4.610" é milhar e "72,5" é decimal */
const lerNumero = (v: unknown) => {
  if (typeof v !== 'string') return Number(v);
  const t = v.trim();
  return Number((/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replaceAll('.', '') : t).replace(',', '.'));
};
const numero = (v: unknown, min = 0, max = 1e9) => {
  const n = lerNumero(v ?? '');
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};
const quando = (v: unknown) => lerData(texto(v)) ? texto(v) : '';
const um = (v: unknown, opcoes: object, padrao: string) => Object.hasOwn(opcoes, String(v)) ? String(v) : padrao;
const depois = (a: string, b: string) => lerData(a)!.getTime() - lerData(b)!.getTime();

const lista = (v: unknown): Bruto[] => Array.isArray(v) ? v : [];
const textos = (v: unknown) => lista(v).map(texto).filter(Boolean).slice(0, 10);
/* Recompensas do evento: limites nos tamanhos para um dado estranho não pesar no banco; null se nada sobrar */
const recompensas = (r: Bruto | undefined) => {
  const fases = lista(r?.fases).slice(0, 40).map(f => ({
    nome: texto(f?.nome), detalhe: texto(f?.detalhe), somar: Boolean(f?.somar),
    linhas: lista(f?.linhas).slice(0, 40).map(l => ({
      quando: texto(l?.quando), vezes: numero(l?.vezes, 0, 1000), premio: texto(l?.premio), nota: texto(l?.nota),
      bp: numero(l?.bp, 0, 100000), epicas: numero(l?.epicas, 0, 100000),
    })).filter(l => l.premio),
  })).filter(f => f.linhas.length);
  const pacotes = lista(r?.pacotes).slice(0, 10).map(p => ({
    nome: texto(p?.nome), carros: texto(p?.carros), custo: textos(p?.custo), blueprints: textos(p?.blueprints), taxa: numero(p?.taxa, 0, 100),
  })).filter(p => p.nome);
  return fases.length || pacotes.length ? { fases, pacotes } : null;
};

const numeros = (o: Bruto | undefined, ...campos: string[]) => Object.fromEntries(campos.map(k => [k, numero(o?.[k])]));
const evolucao = (e: Bruto) => ({
  porEstrela: (e.porEstrela as Bruto[]).slice(0, 6).map(x => ({ ...numeros(x, 'rank', 'cartas', 'velocidade', 'aceleracao', 'controle', 'nitro'), chave: Boolean(x?.chave) })),
  raridade: texto(e.raridade), rankOverclock: numero(e.rankOverclock), tanque: numero(e.tanque), recarga: texto(e.recarga),
  custos: numeros(e.custos, 'melhorias', 'incomuns', 'raras', 'epicas', 'total'),
  epicas: numeros(e.epicas, 'quantidade', 'preco'),
  troca: numeros(e.troca, 'carta', 'incomum', 'rara', 'epica', 'chave'),
});

/* Cada função devolve o registro limpo, ou null se faltar o essencial.
   Vale para os dados automáticos e para as configurações (interesses, avisos, temporada).
   A ordem dos campos importa: a sincronização compara os registros como texto. */
const MODELOS: Record<Loja, (o: Bruto) => Bruto | null> = {
  eventos: o => {
    const r = {
      nome: texto(o.nome), tipo: um(o.tipo, TIPOS, 'gp'), inicio: quando(o.inicio), fim: quando(o.fim), notas: texto(o.notas), imagem: imagemSegura(o.imagem), foto: fotoSegura(o.foto),
      /* a chave só existe quando a wiki trouxe os carros, para a sincronização conseguir preencher eventos já salvos */
      ...(o.carros && { carros: { principal: texto(o.carros.principal), suporte: Array.isArray(o.carros.suporte) ? o.carros.suporte.map(texto).filter(Boolean) : [] } }),
      /* idem para as recompensas */
      ...(o.recompensas && recompensas(o.recompensas) && { recompensas: recompensas(o.recompensas) }),
      /* temporada a que o evento pertence (histórico) */
      ...(o.temporada && { temporada: texto(o.temporada) }),
    };
    return r.nome && r.inicio && r.fim && depois(r.fim, r.inicio) > 0 ? r : null;
  },
  carros: o => {
    const a = o.atributos ?? {};
    const r = {
      nome: texto(o.nome), classe: um(o.classe, CLASSES, 'D'), rank: numero(o.rank), estrelas: Math.round(numero(o.estrelas, 0, 6)),
      atributos: { velocidade: numero(a.velocidade), aceleracao: numero(a.aceleracao), controle: numero(a.controle), nitro: numero(a.nitro) },
      imagem: imagemSegura(o.imagem), foto: fotoSegura(o.foto),
      /* informações vindas das fontes */
      rankInicial: numero(o.rankInicial), rankMax: numero(o.rankMax), pecasTotal: numero(o.pecasTotal), chave: Boolean(o.chave),
      nivel: texto(o.nivel), novo: Boolean(o.novo), fonte: texto(o.fonte),
      /* a chave só existe quando há dados, para a sincronização conseguir preencher carros já salvos */
      ...(Array.isArray(o.evolucao?.porEstrela) && { evolucao: evolucao(o.evolucao) }),
    };
    return r.nome ? r : null;
  },
  noticias: o => {
    const r = { titulo: texto(o.titulo), resumo: texto(o.resumo), fonte: texto(o.fonte), url: urlSegura(texto(o.url)), data: quando(o.data), categoria: um(o.categoria, CATEGORIAS, 'Atualizações'), foto: texto(o.foto) };
    return r.titulo && r.data ? r : null;
  },
  metas: o => {
    const total = numero(o.total, 1);
    const r = { titulo: texto(o.titulo), atual: numero(o.atual, 0, total), total, tipo: um(o.tipo, TIPOS_META, 'outro') };
    return r.titulo ? r : null;
  },
  lembretes: o => {
    const r = { texto: texto(o.texto), quando: quando(o.quando), feito: Boolean(o.feito) };
    return r.texto ? r : null;
  },
  config: o => {
    if (o.id === 'notas') return { texto: String(o.texto ?? '') };
    if (o.id === 'sync') return { gerado: texto(o.gerado), base: o.base && typeof o.base === 'object' ? o.base : {} };
    if (o.id === 'avisos') return {
      ativo: Boolean(o.ativo),
      enviados: Array.isArray(o.enviados) ? o.enviados.map(String).slice(-300) : [],
      fila: Array.isArray(o.fila) ? o.fila.slice(-50).map((f: Bruto) => ({ chave: texto(f?.chave), titulo: texto(f?.titulo), corpo: texto(f?.corpo), destino: texto(f?.destino) })).filter((f: Bruto) => f.chave && f.titulo) : [],
    };
    if (o.id === 'temporadas') return {
      lista: Array.isArray(o.lista) ? o.lista.slice(-40).map((t: Bruto) => ({ nome: texto(t?.nome), inicio: quando(t?.inicio), fim: quando(t?.fim) })).filter((t: Bruto) => t.nome) : [],
    };
    if (o.id === 'nuvem') return { enviado: String(o.enviado ?? ''), visto: String(o.visto ?? '') };
    if (o.id === 'musica') return { ativa: o.ativa !== false, volume: o.volume == null ? 0.3 : numero(o.volume, 0, 1) };
    if (o.id === 'interesses') {
      const lista = (v: unknown) => Array.isArray(v) ? [...new Set(v.map(texto).filter(Boolean))] : [];
      return {
        eventos: lista(o.eventos), carros: lista(o.carros), noticias: lista(o.noticias),
        categorias: Array.isArray(o.categorias) ? o.categorias.map(String).filter(c => Object.hasOwn(CATEGORIAS, c)) : [],
        tenho: lista(o.tenho),
      };
    }
    if (o.id !== 'temporada') return null;
    const r = { nome: texto(o.nome), inicio: quando(o.inicio), fim: quando(o.fim) };
    return r.nome && r.inicio && r.fim && depois(r.fim, r.inicio) >= 0 ? r : null;
  },
};

export const normalizar = <L extends Loja>(loja: L, obj: unknown): Banco[L][number] | null => {
  if (!obj || typeof obj !== 'object') return null;
  const r = MODELOS[loja](obj as Bruto);
  return r && { id: texto((obj as Bruto).id) || novoId(), ...r } as Banco[L][number];
};
