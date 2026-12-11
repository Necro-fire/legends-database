/* Tela de Eventos: temporada, filtro, grupos por data, ficha e cadastro */
import type { CSSProperties } from 'react';
import { config, pegar, remover, salvar } from '../lib/dados';
import { TIPOS } from '../lib/modelos';
import { D, data, diasEntre, fmt, hora, inicioDoDia, paraCampo, restante, fotoDe } from '../lib/util';
import type { Evento, TipoEvento } from '../lib/tipos';
import { abrirFolha, useAgora, useDados, useLembrado } from '../componentes/ui';
import { Barra, Capa, Imagem, SeloTipo, Vazio, tocavel, type NomeCapa } from '../componentes/Pecas';
import { Formulario } from '../componentes/Formulario';

export const CAPA_DO_TIPO: Record<TipoEvento, NomeCapa> = { gp: 'corrida', hunt: 'cidade', spot: 'classeS', star: 'paris', club: 'corrida', esp: 'cidade', tle: 'corrida' };

export const situacao = (e: Evento, agora = Date.now()) =>
  agora >= data(e.fim).getTime() ? 'encerrado' : agora >= data(e.inicio).getTime() ? 'rolando' : 'futuro';

export const periodo = (e: Evento) => {
  const a = data(e.inicio), b = data(e.fim);
  const dia = (d: Date) => `${fmt(d, { weekday: 'short' })} ${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  const umDia = diasEntre(a, b) === 0;
  if (e.inicio.endsWith('T00:00') && e.fim.endsWith('T23:59')) return umDia ? dia(a) : `${dia(a)} até ${dia(b)}`;
  return umDia ? `${dia(a)}, ${hora(a)} às ${hora(b)}` : `${dia(a)} ${hora(a)} até ${dia(b)} ${hora(b)}`;
};

function FichaEvento({ id }: { id: string }) {
  const e = useDados().eventos.find(x => x.id === id);
  const agora = useAgora(30000);
  if (!e) return null;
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
      <button className="btn largo" data-acao="editarEvento" onClick={() => editarEvento(e.id)}>Editar</button>
    </>
  );
}

export const verEvento = (id: string) => abrirFolha(<FichaEvento id={id} />);

export function editarEvento(id?: string, tipo: TipoEvento = 'gp') {
  const e = pegar().eventos.find(x => x.id === id);
  const agora = new Date();
  agora.setMinutes(0, 0, 0);
  abrirFolha(<Formulario
    titulo={e ? 'Editar evento' : 'Novo evento'}
    valores={e ?? { tipo, inicio: paraCampo(agora), fim: paraCampo(new Date(agora.getTime() + 2 * D)) }}
    campos={[
      { n: 'nome', rotulo: 'Nome', obrigatorio: true },
      { n: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: Object.entries(TIPOS).map(([k, v]) => [k, v[0]]) },
      { n: 'inicio', rotulo: 'Começa', tipo: 'datetime-local', obrigatorio: true },
      { n: 'fim', rotulo: 'Termina', tipo: 'datetime-local', obrigatorio: true },
      { n: 'notas', rotulo: 'Notas', tipo: 'textarea' },
      { n: 'imagem', rotulo: 'Imagem', tipo: 'imagem' },
    ]}
    aoSalvar={v => {
      if (!(data(v.fim) > data(v.inicio))) throw new Error('O fim precisa ser depois do começo.');
      return salvar('eventos', { ...e, ...v });
    }}
    aoExcluir={e && (() => remover('eventos', e.id))}
  />, { travada: true });
}

export function editarTemporada() {
  const t = config('temporada');
  const hoje = new Date();
  abrirFolha(<Formulario
    titulo="Temporada"
    valores={t ?? { inicio: paraCampo(hoje, false), fim: paraCampo(new Date(hoje.getTime() + 30 * D), false) }}
    campos={[
      { n: 'nome', rotulo: 'Nome', obrigatorio: true },
      { n: 'inicio', rotulo: 'Começa', tipo: 'date', obrigatorio: true, meia: true },
      { n: 'fim', rotulo: 'Termina', tipo: 'date', obrigatorio: true, meia: true },
    ]}
    aoSalvar={v => {
      if (data(v.fim) < data(v.inicio)) throw new Error('O fim não pode ser antes do começo.');
      return salvar('config', { ...v, id: 'temporada' });
    }}
    aoExcluir={t && (() => remover('config', 'temporada'))}
  />, { travada: true });
}

function CartaoTemporada({ eventos, agora }: { eventos: Evento[]; agora: number }) {
  const t = config('temporada', useDados());
  if (!t) return (
    <>
      <div className="row"><span>Nenhuma temporada definida</span></div>
      <button className="btn mt-2.5" data-acao="temporada" onClick={editarTemporada}>Definir temporada</button>
    </>
  );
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
      <button className="link" data-acao="temporada" onClick={editarTemporada}>Editar temporada</button>
    </>
  );
}

function Linha({ e, agora }: { e: Evento; agora: number }) {
  const a = data(e.inicio);
  return (
    <div className="day">
      <div className={`date ${situacao(e, agora) === 'rolando' ? 'now' : ''}`}><b>{a.getDate()}</b><span>{fmt(a, { month: 'short' })}</span></div>
      <div className="card se toque" style={{ '--c': TIPOS[e.tipo][1] } as CSSProperties} data-acao="verEvento" {...tocavel(() => verEvento(e.id))}>
        <Imagem src={fotoDe(e)} classe="faixa" />
        <SeloTipo tipo={e.tipo} />
        <h4>{e.nome}</h4>
        {e.notas && <p className="corte">{e.notas}</p>}
        <p>{periodo(e)}</p>
      </div>
    </div>
  );
}

export function Eventos() {
  const { eventos } = useDados();
  const agora = useAgora(30000);
  const [filtro, setFiltro] = useLembrado<TipoEvento | 'all'>('eventos', 'all');
  const lista = eventos.filter(e => filtro === 'all' || e.tipo === filtro).sort((x, y) => data(x.inicio).getTime() - data(y.inicio).getTime());
  const limite = agora + 7 * D;
  const grupos: [string, (e: Evento) => boolean][] = [
    ['Rolando agora', e => situacao(e, agora) === 'rolando'],
    ['Próximos 7 dias', e => situacao(e, agora) === 'futuro' && data(e.inicio).getTime() <= limite],
    ['Mais adiante', e => data(e.inicio).getTime() > limite],
  ];
  const antigos = lista.filter(e => situacao(e, agora) === 'encerrado').reverse();
  const linhas = (itens: Evento[]) => <div className="list">{itens.map(e => <Linha key={e.id} e={e} agora={agora} />)}</div>;

  return (
    <>
      <div className="cab">
        <div><h1 className="disp ptitle">Eventos</h1><p className="psub">Calendário da temporada</p></div>
        <button className="btn" data-acao="novoEvento" onClick={() => editarEvento(undefined, filtro === 'all' ? 'gp' : filtro)}>+ Evento</button>
      </div>
      <div className="card season" id="temporada"><CartaoTemporada eventos={eventos} agora={agora} /></div>
      <div className="chips mt-3.5" id="sChips">
        {[['all', 'Todos'], ...Object.entries(TIPOS).map(([k, v]) => [k, v[0]])].map(([v, l]) =>
          <button key={v} className="f" aria-pressed={v === filtro} data-v={v} onClick={() => setFiltro(v as TipoEvento | 'all')}>{l}</button>)}
      </div>
      <div id="sched">
        {grupos.map(([titulo, pertence]) => {
          const itens = lista.filter(pertence);
          return itens.length > 0 && <div key={titulo}><h2 className="disp">{titulo}<span className="ln" /></h2>{linhas(itens)}</div>;
        })}
        {antigos.length > 0 && <details><summary>Encerrados ({antigos.length})</summary>{linhas(antigos)}</details>}
        {lista.length === 0 &&
          <Vazio texto={eventos.length ? 'Nenhum evento desse tipo.' : 'Nenhum evento cadastrado ainda.'}>
            <button className="btn" data-acao="novoEvento" onClick={() => editarEvento()}>Cadastrar evento</button>
          </Vazio>}
      </div>
    </>
  );
}
