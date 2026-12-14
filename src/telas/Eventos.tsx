/* Tela de Eventos: temporada, filtro por tipo, calendário (minimizado, com seleção de período), grupos por data e ficha (só leitura) */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { config } from '../lib/dados';
import { TIPOS } from '../lib/modelos';
import { interesses, marcado } from '../lib/interesses';
import { D, carrosCitados, data, diasEntre, fmt, hora, inicioDoDia, paraCampo, restante, fotoDe } from '../lib/util';
import type { Carro, Evento, TipoEvento } from '../lib/tipos';
import { abrirFolha, useAgora, useDados, useLembrado } from '../componentes/ui';
import { Barra, Capa, Imagem, Selo, SeloTipo, Vazio, tocavel, type NomeCapa } from '../componentes/Pecas';
import { BotaoInteresse } from '../componentes/Interesse';
import { RecompensasDoEvento } from '../componentes/Recompensas';
import { CartaoCarro } from './Carros';

export const CAPA_DO_TIPO: Record<TipoEvento, NomeCapa> = { gp: 'corrida', hunt: 'cidade', spot: 'classeS', star: 'paris', club: 'corrida', esp: 'cidade', tle: 'corrida', sem: 'corrida' };

export const situacao = (e: Evento, agora = Date.now()) =>
  agora >= data(e.fim).getTime() ? 'encerrado' : agora >= data(e.inicio).getTime() ? 'rolando' : 'futuro';

export const periodo = (e: Evento) => {
  const a = data(e.inicio), b = data(e.fim);
  const dia = (d: Date) => `${fmt(d, { weekday: 'short' })} ${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  const umDia = diasEntre(a, b) === 0;
  if (e.inicio.endsWith('T00:00') && e.fim.endsWith('T23:59')) return umDia ? dia(a) : `${dia(a)} até ${dia(b)}`;
  return umDia ? `${dia(a)}, ${hora(a)} às ${hora(b)}` : `${dia(a)} ${hora(a)} até ${dia(b)} ${hora(b)}`;
};

const chaveDia = (d: Date) => paraCampo(d, false);
const seguinte = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);

/* Chaves "AAAA-MM-DD" de todos os dias entre duas chaves, inclusive */
export function diasEntreChaves(de: string, ate: string): string[] {
  const dias: string[] = [];
  for (let d = data(de), fim = data(ate); d <= fim; d = seguinte(d)) dias.push(chaveDia(d));
  return dias;
}

/* Dias em que o evento acontece. Se o fim cai à meia-noite, o dia seguinte não conta. */
export function diasDo(e: Evento): string[] {
  const a = inicioDoDia(data(e.inicio));
  let b = inicioDoDia(data(e.fim));
  if (e.fim.endsWith('T00:00') && b > a) b = new Date(b.getFullYear(), b.getMonth(), b.getDate() - 1);
  return diasEntreChaves(chaveDia(a), chaveDia(b));
}

/* Dos carros do evento, os que o dono ainda não marcou como "tenho" */
function CarrosQueFaltam({ lista }: { lista: Carro[] }) {
  const meus = new Set(interesses(useDados()).tenho);
  const faltam = lista.filter(c => !meus.has(c.id));
  return (
    <div>
      <h2 className="disp">Carros que faltam</h2>
      <p className="mut">
        Você tem {lista.length - faltam.length} de {lista.length}.
        {meus.size === 0 && ' Toque em "Tenho este carro" na ficha de cada carro para este controle funcionar.'}
      </p>
      {faltam.length > 0
        ? <div className="cars">{faltam.map(c => <CartaoCarro key={c.id} c={c} />)}</div>
        : <p><strong>Você já tem todos os carros deste evento.</strong></p>}
    </div>
  );
}

function FichaEvento({ id }: { id: string }) {
  const { eventos, carros } = useDados();
  const e = eventos.find(x => x.id === id);
  const agora = useAgora(30000);
  if (!e) return null;
  const porId = new Map(carros.map(c => [c.id, c]));
  const achar = (ids: string[]) => ids.map(i => porId.get(i)).filter((c): c is Carro => Boolean(c));
  /* Carros da página do evento na wiki (principal e de suporte). Evento sem página na wiki: casa os nomes citados no texto com a lista de carros */
  const principal = e.carros?.principal ? achar([e.carros.principal]) : [];
  const suporte = e.carros ? achar(e.carros.suporte) : carrosCitados(`${e.nome}. ${e.notas}`, carros);
  const grupos: [string, Carro[]][] = [['Carro principal', principal], [principal.length ? 'Carros de suporte' : 'Carros do evento', suporte]];
  const s = situacao(e, agora), a = data(e.inicio).getTime(), b = data(e.fim).getTime();
  return (
    <>
      <div className="th"><Capa src={fotoDe(e)} nome={CAPA_DO_TIPO[e.tipo]} /></div>
      <SeloTipo tipo={e.tipo} />
      <h1 className="disp titulo-folha">{e.nome}</h1>
      <p className="mut">{periodo(e)}</p>
      <p><strong>{s === 'rolando' ? `Termina em ${restante(b - agora)}` : s === 'futuro' ? `Começa em ${restante(a - agora)}` : 'Encerrado'}</strong></p>
      <Barra fracao={(agora - a) / (b - a)} cor={TIPOS[e.tipo][1]} />
      {e.notas && <p className="texto">{e.notas}</p>}
      <BotaoInteresse tipo="eventos" id={e.id} />
      {e.carros && principal.length + suporte.length > 0 && <CarrosQueFaltam lista={[...principal, ...suporte]} />}
      {grupos.map(([titulo, lista]) => titulo && lista.length > 0 &&
        <div key={titulo}>
          <h2 className="disp">{titulo}</h2>
          <div className="cars">{lista.map(c => <CartaoCarro key={c.id} c={c} />)}</div>
        </div>)}
      {e.recompensas && <RecompensasDoEvento r={e.recompensas} />}
    </>
  );
}

export const verEvento = (id: string) => abrirFolha(<FichaEvento id={id} />);

function CartaoTemporada({ eventos, agora }: { eventos: Evento[]; agora: number }) {
  const t = config('temporada', useDados());
  if (!t) return <div className="row"><span>Temporada ainda não informada pelo site.</span></div>;
  const a = data(t.inicio), b = data(t.fim);
  const total = diasEntre(a, b) + 1, n = diasEntre(a, inicioDoDia(new Date(agora)));
  const partes = Math.min(total, 40), atual = Math.floor(n / total * partes);
  return (
    <>
      <div className="row"><span>{t.nome}</span><span>{fmt(a, { day: 'numeric', month: 'short' })} a {fmt(b, { day: 'numeric', month: 'short' })}</span></div>
      <div className="mt-1.5">{n < 0 ? <b>Em {-n} d</b> : n >= total ? <b>Encerrada</b> : <><b>Dia {n + 1}</b> <span className="mut">de {total}</span></>}</div>
      <div className="seg">{Array.from({ length: partes }, (_, i) => <i key={i} className={i < atual ? 'd' : i === atual && n >= 0 ? 't' : ''} />)}</div>
      <div className="row">
        <span>{eventos.filter(e => situacao(e, agora) === 'rolando').length} rolando agora</span>
        <span>{n < total ? `${total - Math.max(0, n) - 1} dias restantes` : ''}</span>
      </div>
    </>
  );
}

export function Linha({ e, agora }: { e: Evento; agora: number }) {
  const a = data(e.inicio);
  const interessado = marcado('eventos', e.id, useDados());
  return (
    <div className="day">
      <div className={`date ${situacao(e, agora) === 'rolando' ? 'now' : ''}`}><b>{a.getDate()}</b><span>{fmt(a, { month: 'short' })}</span></div>
      <div className="card se toque" style={{ '--c': TIPOS[e.tipo][1] } as CSSProperties} data-acao="verEvento" {...tocavel(() => verEvento(e.id))}>
        <Imagem src={fotoDe(e)} classe="faixa" />
        <SeloTipo tipo={e.tipo} />
        {interessado && <Selo texto="Interesse" cor="#ffd21f" />}
        <h4>{e.nome}</h4>
        {e.notas && <p className="corte">{e.notas}</p>}
        <p>{periodo(e)}</p>
      </div>
    </div>
  );
}

/* ---- calendário: semana começa no domingo; o período vai do primeiro ao último dia tocado ---- */
const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
type Periodo = { de: string; ate: string | null };

interface PropsCalendario { eventos: Evento[]; agora: number; periodo: Periodo | null; escolher: (dia: string) => void; limpar: () => void }

function Calendario({ eventos, agora, periodo, escolher, limpar }: PropsCalendario) {
  const hoje = new Date(agora);
  const [mes, setMes] = useState(() => {
    const base = periodo ? data(periodo.de) : hoje;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const porDia = new Map<string, Evento[]>();
  for (const e of eventos) for (const k of diasDo(e)) porDia.set(k, [...(porDia.get(k) ?? []), e]);

  const diasNoMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const celulas: (string | null)[] = [
    ...Array.from({ length: mes.getDay() }, () => null),
    ...Array.from({ length: diasNoMes }, (_, i) => chaveDia(new Date(mes.getFullYear(), mes.getMonth(), i + 1))),
  ];
  while (celulas.length % 7) celulas.push(null);

  const titulo = fmt(mes, { month: 'long', year: 'numeric' });
  const tituloMaiusculo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
  const mesAtual = mes.getTime() === new Date(hoje.getFullYear(), hoje.getMonth(), 1).getTime();
  const passar = (n: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  const fim = periodo ? periodo.ate ?? periodo.de : null;

  return (
    <div className="card cal-caixa" id="calendario">
      <div className="cal-cab">
        <button className="ib" aria-label="Mês anterior" onClick={() => passar(-1)}><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg></button>
        <h3 className="disp">{tituloMaiusculo}</h3>
        <button className="ib" aria-label="Próximo mês" onClick={() => passar(1)}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>
      </div>
      {!mesAtual && <button className="link centro" onClick={() => setMes(new Date(hoje.getFullYear(), hoje.getMonth(), 1))}>Voltar para hoje</button>}
      <div className="cal">
        {SEMANA.map((s, i) => <span key={i} className="cal-sem" aria-hidden="true">{s}</span>)}
        {celulas.map((k, i) => {
          if (!k) return <span key={i} />;
          const doDia = porDia.get(k) ?? [];
          const tipos = [...new Set(doDia.map(e => e.tipo))];
          const numero = Number(k.slice(8));
          const ponta = periodo && (k === periodo.de || k === fim);
          const dentro = periodo && fim && k > periodo.de && k < fim;
          return (
            <button key={k} className={`dia ${k === chaveDia(hoje) ? 'hoje' : ''} ${dentro ? 'faixa' : ''}`} aria-pressed={Boolean(ponta)}
              aria-label={`${numero} de ${titulo}: ${doDia.length} ${doDia.length === 1 ? 'evento' : 'eventos'}`}
              onClick={() => escolher(k)}>
              <b>{numero}</b>
              <span className="pts">{tipos.slice(0, 4).map(t => <i key={t} style={{ background: TIPOS[t][1] }} />)}</span>
            </button>
          );
        })}
      </div>
      <div className="cal-rodape">
        <p className="fas" role="status">
          {!periodo ? 'Toque no primeiro dia do período.' : !periodo.ate ? 'Agora toque no último dia. Toque de novo no mesmo dia para ver só ele.' : 'Período escolhido.'}
        </p>
        {periodo && <button className="link" onClick={limpar}>Limpar</button>}
      </div>
    </div>
  );
}

const IconeCalendario = () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;

const diaCurto = (k: string) => fmt(data(k), { day: 'numeric', month: 'short' });

/* Eventos encerrados, agrupados pela temporada a que pertencem (a mais recente primeiro) */
function Historico({ eventos, linhas }: { eventos: Evento[]; linhas: (itens: Evento[]) => ReactNode }) {
  const temporadas = config('temporadas', useDados())?.lista ?? [];
  const grupos = new Map<string, Evento[]>();
  for (const e of eventos) grupos.set(e.temporada ?? 'Temporada anterior', [...(grupos.get(e.temporada ?? 'Temporada anterior') ?? []), e]);
  const recente = (itens: Evento[]) => Math.max(...itens.map(e => data(e.inicio).getTime()));
  return (
    <details>
      <summary>Histórico ({eventos.length})</summary>
      {[...grupos].sort((a, b) => recente(b[1]) - recente(a[1])).map(([nome, itens]) => {
        const t = temporadas.find(x => x.nome === nome);
        return (
          <div key={nome}>
            <h2 className="disp">{nome}<span className="ln" /><small>{itens.length}</small></h2>
            {t && <p className="fas">Temporada de {diaCurto(t.inicio)} a {diaCurto(t.fim)}</p>}
            {linhas(itens)}
          </div>
        );
      })}
    </details>
  );
}

export function Eventos() {
  const { eventos } = useDados();
  const agora = useAgora(30000);
  const [filtro, setFiltro] = useLembrado<TipoEvento | 'all'>('eventos', 'all');
  const [aberto, setAberto] = useState(false);
  const [escolhido, setEscolhido] = useState<Periodo | null>(null);
  const lista = eventos.filter(e => filtro === 'all' || e.tipo === filtro).sort((x, y) => data(x.inicio).getTime() - data(y.inicio).getTime());
  const limite = agora + 7 * D;
  const grupos: [string, (e: Evento) => boolean][] = [
    ['Rolando agora', e => situacao(e, agora) === 'rolando'],
    ['Próximos 7 dias', e => situacao(e, agora) === 'futuro' && data(e.inicio).getTime() <= limite],
    ['Mais adiante', e => data(e.inicio).getTime() > limite],
  ];
  const antigos = lista.filter(e => situacao(e, agora) === 'encerrado').reverse();
  const linhas = (itens: Evento[]) => <div className="list">{itens.map(e => <Linha key={e.id} e={e} agora={agora} />)}</div>;

  /* Primeiro toque abre o período, o segundo fecha (na ordem certa) e minimiza o calendário */
  const escolher = (dia: string) => {
    if (!escolhido || escolhido.ate) return setEscolhido({ de: dia, ate: null });
    const [de, ate] = [escolhido.de, dia].sort();
    setEscolhido({ de, ate });
    setAberto(false);
  };
  const limpar = () => setEscolhido(null);

  const de = escolhido?.de, ate = escolhido ? escolhido.ate ?? escolhido.de : undefined;
  const porDiaDoPeriodo = de && ate
    ? diasEntreChaves(de, ate).map(k => [k, lista.filter(e => diasDo(e).includes(k))] as const).filter(([, itens]) => itens.length)
    : [];
  const totalNoPeriodo = new Set(porDiaDoPeriodo.flatMap(([, itens]) => itens.map(e => e.id))).size;

  return (
    <>
      <div className="cab">
        <div><h1 className="disp ptitle">Eventos</h1><p className="psub">Calendário da temporada</p></div>
        <button className={`btn ${aberto ? '' : 'sec'}`} data-acao="calendario" aria-expanded={aberto} aria-controls="calendario" onClick={() => setAberto(!aberto)}>
          <span className="btn-icone"><IconeCalendario /> Calendário</span>
        </button>
      </div>
      <div className="card season" id="temporada"><CartaoTemporada eventos={eventos} agora={agora} /></div>
      <div className="chips mt-3.5" id="sChips">
        {[['all', 'Todos'], ...Object.entries(TIPOS).map(([k, v]) => [k, v[0]])].map(([v, l]) =>
          <button key={v} className="f" aria-pressed={v === filtro} data-v={v} onClick={() => setFiltro(v as TipoEvento | 'all')}>{l}</button>)}
      </div>
      {aberto && <Calendario eventos={lista} agora={agora} periodo={escolhido} escolher={escolher} limpar={limpar} />}
      {de && ate && (
        <div className="filtro-periodo" role="status">
          <span>{de === ate ? diaCurto(de) : `${diaCurto(de)} a ${diaCurto(ate)}`} · {totalNoPeriodo} {totalNoPeriodo === 1 ? 'evento' : 'eventos'}</span>
          <button className="link" onClick={limpar}>Limpar</button>
        </div>
      )}
      <div id="sched">
        {de && ate ? (
          <>
            {porDiaDoPeriodo.map(([k, itens]) => (
              <div key={k}>
                <h2 className="disp">{fmt(data(k), { weekday: 'long', day: 'numeric', month: 'long' })}<span className="ln" /><small>{itens.length}</small></h2>
                {linhas(itens)}
              </div>
            ))}
            {porDiaDoPeriodo.length === 0 && <Vazio texto="Nenhum evento nesse período." />}
          </>
        ) : (
          <>
            {grupos.map(([titulo, pertence]) => {
              const itens = lista.filter(pertence);
              return itens.length > 0 && <div key={titulo}><h2 className="disp">{titulo}<span className="ln" /></h2>{linhas(itens)}</div>;
            })}
            {antigos.length > 0 && <Historico eventos={antigos} linhas={linhas} />}
            {lista.length === 0 &&
              <Vazio texto={eventos.length ? 'Nenhum evento desse tipo.' : 'Nenhum evento carregado. Toque em Atualizar dados no menu.'} />}
          </>
        )}
      </div>
    </>
  );
}
