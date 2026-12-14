/* Painel de busca e filtros da tela de Carros, em estilo "HUD" de jogo. Só mostra e muda os filtros; quem filtra é buscaCarros.ts. */
import { useState, type ReactNode } from 'react';
import { CLASSES } from '../lib/modelos';
import type { Classe } from '../lib/tipos';
import { COMECA_CRESCENTE, FILTROS_PADRAO, PESOS_INDICE, ROTULO_ORDEM, filtrosAtivos, type Filtros, type Ordem } from '../lib/buscaCarros';
import { Emblema } from './Emblema';

export interface MarcaContada { marca: string; slug: string; total: number }

interface Props {
  f: Filtros;
  mudar: (parte: Partial<Filtros>) => void;
  achados: number; total: number;
  marcas: MarcaContada[];
  rankTopo: number; velocidadeTopo: number;
  temporada?: string;
  porEstrela: Record<number, number>;
  comparando: boolean; alternarComparar: () => void;
}

const alternarEm = <T,>(lista: T[], item: T) => lista.includes(item) ? lista.filter(x => x !== item) : [...lista, item];
const num = (n: number) => n.toLocaleString('pt-BR');
const CLASSES_FILTRO = (Object.keys(CLASSES) as Classe[]).filter(c => c !== '?').reverse(); // S primeiro, como no jogo

function Grupo({ titulo, dica, children }: { titulo: string; dica?: string; children: ReactNode }) {
  return (
    <fieldset className="hud-grupo">
      <legend>{titulo}{dica && <small>{dica}</small>}</legend>
      {children}
    </fieldset>
  );
}

const Chip = ({ ligado, aoTocar, children, cor }: { ligado: boolean; aoTocar: () => void; children: ReactNode; cor?: string }) =>
  <button type="button" className="f hud-chip" aria-pressed={ligado} onClick={aoTocar} style={cor ? { ['--cor' as string]: cor } : undefined}>{children}</button>;

export function PainelBusca({ f, mudar, achados, total, marcas, rankTopo, velocidadeTopo, temporada, porEstrela, comparando, alternarComparar }: Props) {
  const [aberto, setAberto] = useState(false);
  const ativos = filtrosAtivos(f);
  const nomeDaMarca = (slug: string) => marcas.find(m => m.slug === slug)?.marca ?? slug;

  /* Resumo dos filtros ligados, cada um com o jeito de desligá-lo */
  const etiquetas: { chave: string; texto: string; tirar: () => void }[] = [
    ...f.marcas.map(s => ({ chave: 'm' + s, texto: nomeDaMarca(s), tirar: () => mudar({ marcas: f.marcas.filter(x => x !== s) }) })),
    ...f.classes.map(c => ({ chave: 'c' + c, texto: `Classe ${c}`, tirar: () => mudar({ classes: f.classes.filter(x => x !== c) }) })),
    ...f.estrelas.map(e => ({ chave: 'e' + e, texto: `${e}★`, tirar: () => mudar({ estrelas: f.estrelas.filter(x => x !== e) }) })),
    ...([
      ['interesse', 'Interesse'], ['tenho', 'Tenho'], ['naoTenho', 'Não tenho'], ['novos', 'Novos'],
      ['naTemporada', 'Na temporada'], ['principal', 'Carro principal'], ['soAtributos', 'Com atributos'], ['melhoresDaClasse', 'Melhores da classe'],
    ] as const).filter(([k]) => f[k]).map(([k, t]) => ({ chave: k, texto: t, tirar: () => mudar({ [k]: false }) })),
    ...(f.rankMin > 0 || f.rankMax > 0 ? [{ chave: 'rank', texto: `Rank ${num(f.rankMin)}–${f.rankMax ? num(f.rankMax) : 'máx.'}`, tirar: () => mudar({ rankMin: 0, rankMax: 0 }) }] : []),
    ...(f.velMin > 0 ? [{ chave: 'vel', texto: `≥ ${f.velMin} km/h`, tirar: () => mudar({ velMin: 0 }) }] : []),
  ];

  const trocarOrdem = (ordem: Ordem) => mudar({ ordem, crescente: COMECA_CRESCENTE.includes(ordem) });
  const limpar = () => mudar({ ...FILTROS_PADRAO, busca: f.busca, ordem: f.ordem, crescente: f.crescente });

  return (
    <section className="hud" aria-label="Busca de carros">
      <div className="hud-topo">
        <span className="hud-tag">Busca avançada</span>
        <span className="hud-cont" role="status" aria-live="polite"><b>{achados}</b> de {total} carros</span>
      </div>

      <label className="search hud-busca">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <input id="q" type="search" placeholder="Carro ou marca (ex.: ferrari 296)" aria-label="Buscar carro ou marca" autoComplete="off"
          value={f.busca} onInput={e => mudar({ busca: e.currentTarget.value })} onChange={() => {}} />
        {f.busca && <button type="button" className="hud-x" aria-label="Limpar a busca" onClick={() => mudar({ busca: '' })}>×</button>}
      </label>

      <div className="hud-barra">
        <button type="button" className="f hud-filtros" aria-pressed={aberto} aria-expanded={aberto} aria-controls="painel-filtros" data-acao="filtros" onClick={() => setAberto(!aberto)}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          Filtros{ativos > 0 && <i className="hud-n">{ativos}</i>}
        </button>
        <button type="button" className="f" aria-pressed={comparando} data-acao="comparar" onClick={alternarComparar}>Comparar</button>
        <select className="hud-ordem" aria-label="Ordenar por" value={f.ordem} onChange={e => trocarOrdem(e.target.value as Ordem)}>
          {(Object.keys(ROTULO_ORDEM) as Ordem[]).map(o => <option key={o} value={o}>{ROTULO_ORDEM[o]}</option>)}
        </select>
        <button type="button" className="f hud-sentido" data-acao="sentido" aria-label={f.crescente ? 'Ordem crescente. Tocar para decrescente' : 'Ordem decrescente. Tocar para crescente'}
          onClick={() => mudar({ crescente: !f.crescente })}>
          <span aria-hidden="true">{f.crescente ? '▲' : '▼'}</span> {f.crescente ? 'Cresc.' : 'Decresc.'}
        </button>
      </div>

      {etiquetas.length > 0 &&
        <div className="hud-ativos" aria-label="Filtros ligados">
          {etiquetas.map(e => <button key={e.chave} type="button" className="hud-etq" onClick={e.tirar} aria-label={`Tirar filtro ${e.texto}`}>{e.texto} <span aria-hidden="true">×</span></button>)}
          <button type="button" className="hud-etq limpar" onClick={limpar}>Limpar tudo</button>
        </div>}

      {aberto &&
        <div className="hud-painel" id="painel-filtros">
          <Grupo titulo="Marcas" dica={f.marcas.length ? `${f.marcas.length} escolhida${f.marcas.length > 1 ? 's' : ''}` : `${marcas.length} marcas`}>
            <div className="marcas">
              {marcas.map(m =>
                <button key={m.slug} type="button" className="marca" aria-pressed={f.marcas.includes(m.slug)} onClick={() => mudar({ marcas: alternarEm(f.marcas, m.slug) })}>
                  <Emblema marca={m.marca} tamanho={34} />
                  <span>{m.marca}</span>
                  <small>{m.total}</small>
                </button>)}
            </div>
          </Grupo>

          <Grupo titulo="Classe">
            <div className="chips-quebra">
              {CLASSES_FILTRO.map(c => <Chip key={c} ligado={f.classes.includes(c)} cor={CLASSES[c]} aoTocar={() => mudar({ classes: alternarEm(f.classes, c) })}>Classe {c}</Chip>)}
            </div>
          </Grupo>

          <Grupo titulo="Estrelas" dica="no máximo do carro">
            <div className="chips-quebra">
              {[6, 5, 4, 3].map(n =>
                <Chip key={n} ligado={f.estrelas.includes(n)} aoTocar={() => mudar({ estrelas: alternarEm(f.estrelas, n) })}>
                  {n}★ <small>{porEstrela[n] ?? 0}</small>
                </Chip>)}
            </div>
          </Grupo>

          <Grupo titulo="Minha garagem">
            <div className="chips-quebra">
              <Chip ligado={f.interesse} aoTocar={() => mudar({ interesse: !f.interesse })}>Só os de interesse</Chip>
              <Chip ligado={f.tenho} aoTocar={() => mudar({ tenho: !f.tenho, naoTenho: false })}>Só os que tenho</Chip>
              <Chip ligado={f.naoTenho} aoTocar={() => mudar({ naoTenho: !f.naoTenho, tenho: false })}>Os que faltam</Chip>
              <Chip ligado={f.novos} aoTocar={() => mudar({ novos: !f.novos })}>Novos</Chip>
            </div>
          </Grupo>

          <Grupo titulo="Eventos da temporada" dica={temporada}>
            <div className="chips-quebra">
              <Chip ligado={f.naTemporada} aoTocar={() => mudar({ naTemporada: !f.naTemporada })}>Em algum evento</Chip>
              <Chip ligado={f.principal} aoTocar={() => mudar({ principal: !f.principal })}>Carro principal</Chip>
            </div>
            <p className="fas">Os carros de cada evento são os que a wiki informa; pode faltar evento.</p>
          </Grupo>

          <Grupo titulo="Desempenho">
            <label className="faixa">
              <span>Rank mínimo <b>{num(f.rankMin)}</b></span>
              <input type="range" min={0} max={rankTopo} step={50} value={f.rankMin} aria-label="Rank mínimo"
                onChange={e => { const v = Number(e.target.value); mudar({ rankMin: v, rankMax: f.rankMax && f.rankMax < v ? v : f.rankMax }); }} />
            </label>
            <label className="faixa">
              <span>Rank máximo <b>{f.rankMax ? num(f.rankMax) : 'sem limite'}</b></span>
              <input type="range" min={0} max={rankTopo} step={50} value={f.rankMax || rankTopo} aria-label="Rank máximo"
                onChange={e => { const v = Number(e.target.value); mudar({ rankMax: v >= rankTopo ? 0 : v, rankMin: Math.min(f.rankMin, v) }); }} />
            </label>
            <label className="faixa">
              <span>Velocidade mínima <b>{f.velMin ? `${f.velMin} km/h` : 'qualquer'}</b></span>
              <input type="range" min={0} max={velocidadeTopo} step={10} value={f.velMin} aria-label="Velocidade mínima" onChange={e => mudar({ velMin: Number(e.target.value) })} />
            </label>
            <div className="chips-quebra">
              <Chip ligado={f.soAtributos} aoTocar={() => mudar({ soAtributos: !f.soAtributos })}>Só com atributos</Chip>
              <Chip ligado={f.melhoresDaClasse} aoTocar={() => mudar({ melhoresDaClasse: !f.melhoresDaClasse })}>Melhores da classe</Chip>
            </div>
            <p className="fas">
              “Melhores da classe” são os 10 de maior <b>índice de corrida</b> em cada classe. O índice é uma conta do app com os atributos que a wiki publica
              (aceleração {PESOS_INDICE.aceleracao * 100}%, controle {PESOS_INDICE.controle * 100}%, nitro {PESOS_INDICE.nitro * 100}%, velocidade {PESOS_INDICE.velocidade * 100}%).
              Não é opinião de jogadores nem ranking oficial de multiplayer. Só entra quem tem atributos publicados.
            </p>
          </Grupo>

          <div className="hud-rodape">
            <button type="button" className="btn sec" onClick={limpar} disabled={ativos === 0}>Limpar filtros</button>
            <button type="button" className="btn" onClick={() => setAberto(false)}>Ver {achados} carro{achados === 1 ? '' : 's'}</button>
          </div>
        </div>}
    </section>
  );
}
