/* Tela de Carros: busca, filtros, ordenação, interesse e ficha (só leitura) */
import { useDeferredValue, useMemo, useState } from 'react';
import { CLASSES } from '../lib/modelos';
import { config } from '../lib/dados';
import { interesses, marcado, tenho } from '../lib/interesses';
import { FILTROS_PADRAO, calcularIndices, carrosDaTemporada, filtrar, filtrosAtivos, melhoresPorClasse, textoDaOrdem, type Contexto, type Filtros } from '../lib/buscaCarros';
import { marcaDe, marcasDe } from '../lib/marcas';
import { fotoDe, semente } from '../lib/util';
import type { Carro, Evolucao } from '../lib/tipos';
import { abrirFolha, useDados, useLembrado } from '../componentes/ui';
import { Barra, Garagem, Imagem, Info, Tabela, Vazio } from '../componentes/Pecas';
import { BotaoInteresse, BotaoTenho } from '../componentes/Interesse';
import { Emblema } from '../componentes/Emblema';
import { PainelBusca } from '../componentes/PainelBusca';

const WIKI = 'https://asphalt.fandom.com/wiki/Vehicle_list_(Asphalt_Legends)';

const AvisoFas = () =>
  <p className="fas">Dados e fotos de fãs (<a href={WIKI} target="_blank" rel="noopener noreferrer">Asphalt Wiki</a>, CC BY-SA). Podem ter erros ou estar desatualizados.</p>;

const ou = (v: number, sufixo = '') => v ? v.toLocaleString('pt-BR') + sufixo : '—';
const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const Estrelas = ({ n }: { n: number }) => <>{'★'.repeat(n)}<span className="apagada">{'★'.repeat(6 - n)}</span></>;

const CapaCarro = ({ c }: { c: Carro }) =>
  <Imagem src={fotoDe(c)} classe="capa" reserva={<Garagem cor={CLASSES[c.classe]} semente={semente(c.id)} />} />;

const Atributo = ({ rotulo, v, max }: { rotulo: string; v: number; max: number }) =>
  <div className="stat"><span>{rotulo}</span><Barra fracao={v / max} cor="linear-gradient(90deg,var(--pur2),var(--cy))" /><b>{ou(v)}</b></div>;

function EstrelasEPecas({ e, total }: { e: Evolucao; total: number }) {
  const { custos, epicas, troca } = e;
  const cartas = e.porEstrela.reduce((s, x) => s + x.cartas, 0);
  const comChave = e.porEstrela.some(x => x.chave);
  const soma = custos.melhorias + custos.incomuns + custos.raras + custos.epicas;
  return (
    <>
      {e.porEstrela.length > 0 && <>
        <h2>Por estrela</h2>
        <Tabela colunas={['Estrela', 'Rank máx.', 'Blueprints' + (e.raridade && ` (${e.raridade}s)`)]}
          linhas={e.porEstrela.map((x, i) => [`${i + 1}★`, ou(x.rank), [x.chave && 'Chave', x.cartas && ou(x.cartas)].filter(Boolean).join(' + ') || '—'])} />
        {total > 0 && cartas !== total && <p className="fas">Na wiki, a soma por estrela ({ou(cartas)}) não bate com o total informado ({ou(total)}).</p>}
        {e.rankOverclock > 0 && <Info rotulo="Rank com overclock">{ou(e.rankOverclock)}</Info>}
        {e.tanque > 0 && <Info rotulo="Combustível">{e.tanque}{e.recarga && ` (recarga ${e.recarga})`}</Info>}
      </>}
      {e.porEstrela.some(x => x.velocidade) && <>
        <h2>Atributos por estrela</h2>
        <Tabela colunas={['Estrela', 'km/h', 'Acel.', 'Contr.', 'Nitro']}
          linhas={e.porEstrela.map((x, i) => [`${i + 1}★`, ou(x.velocidade), ou(x.aceleracao), ou(x.controle), ou(x.nitro)])} />
      </>}
      {custos.total > 0 && <>
        <h2>Custo até o máximo</h2>
        <p className="fas">Valores em créditos.</p>
        <Info rotulo="Melhorias">{ou(custos.melhorias)}</Info>
        <Info rotulo="Peças importadas incomuns">{ou(custos.incomuns)}</Info>
        <Info rotulo="Peças importadas raras">{ou(custos.raras)}</Info>
        <Info rotulo="Peças importadas épicas">{ou(custos.epicas)}</Info>
        <Info rotulo="Total">{ou(custos.total)}</Info>
        {soma !== custos.total && <p className="fas">Na wiki, a soma das parcelas não bate com o total deste carro.</p>}
      </>}
      {epicas.quantidade > 0 && <>
        <h2>Peças épicas</h2>
        <Info rotulo="Quantidade">{epicas.quantidade}</Info>
        {epicas.preco > 0 && <>
          <Info rotulo="Preço de cada">{ou(epicas.preco, ' Moedas de Troca')}</Info>
          <Info rotulo="Todas na loja">{ou(epicas.quantidade * epicas.preco, ' Moedas de Troca')}</Info>
        </>}
        <p className="fas">Quantidade e preço seguem a regra geral por classe. Alguns carros especiais não têm peça à venda.</p>
      </>}
      {troca.incomum > 0 && <>
        <h2>Troca de repetidas</h2>
        <p className="fas">Moedas de Troca que você recebe por unidade.</p>
        {troca.carta > 0 && <Info rotulo="Blueprint deste carro">{ou(troca.carta)}</Info>}
        <Info rotulo="Peça incomum">{ou(troca.incomum)}</Info>
        <Info rotulo="Peça rara">{ou(troca.rara)}</Info>
        <Info rotulo="Peça épica">{ou(troca.epica)}</Info>
        {comChave && <Info rotulo="Chave">{ou(troca.chave)}</Info>}
      </>}
    </>
  );
}

function FichaCarro({ id }: { id: string }) {
  const c = useDados().carros.find(x => x.id === id);
  if (!c) return null;
  const a = c.atributos;
  const temAtributos = Object.values(a).some(Boolean);
  return (
    <>
      <div className="th"><CapaCarro c={c} /></div>
      <h1 className="disp titulo-folha">{c.nome}</h1>
      <p className="mut">Classe {c.classe} · <span className="st"><Estrelas n={c.estrelas} /></span> · Rank {ou(c.rank)}</p>
      <p className="ficha-marca"><Emblema marca={marcaDe(c.nome)} tamanho={30} /><span>{marcaDe(c.nome)}</span></p>
      {temAtributos
        ? <><Atributo rotulo="Velocidade" v={a.velocidade} max={500} /><Atributo rotulo="Aceleração" v={a.aceleracao} max={100} /><Atributo rotulo="Controle" v={a.controle} max={100} /><Atributo rotulo="Nitro" v={a.nitro} max={100} /></>
        : <p className="mut">Atributos ainda não disponíveis.</p>}
      {temAtributos && c.nivel && <p className="fas">Atributos da wiki no nível {c.nivel}.</p>}
      {c.rankMax > 0 && <Info rotulo="Rank inicial → máximo">{ou(c.rankInicial)} → {ou(c.rankMax)}</Info>}
      {c.pecasTotal > 0 && <Info rotulo="Blueprints até o máximo">{c.pecasTotal}{c.chave ? ' + chave' : ''}</Info>}
      {c.fonte === 'wiki' && <AvisoFas />}
      {c.fonte === 'site' && <p className="fas">Carro anunciado no site oficial; classe e atributos ainda não publicados.</p>}
      <BotaoInteresse tipo="carros" id={c.id} />
      <BotaoTenho id={c.id} />
      {c.evolucao && <EstrelasEPecas e={c.evolucao} total={c.pecasTotal} />}
    </>
  );
}

export const verCarro = (id: string) => abrirFolha(<FichaCarro id={id} />);

/* ---- comparação lado a lado ---- */
const ORDEM_CLASSE = ['?', 'D', 'C', 'B', 'A', 'S'];

interface LinhaComparacao { rotulo: string; a: number; b: number; texto: (n: number) => string; vence: boolean; diferenca: boolean }

/* Maior é melhor nas linhas com `vence`. Valor 0 = a fonte não traz, então não entra na comparação. */
export function linhasDaComparacao(x: Carro, y: Carro): LinhaComparacao[] {
  const num = (n: number) => ou(n);
  const linha = (rotulo: string, a: number, b: number, texto = num, vence = true, diferenca = true): LinhaComparacao => ({ rotulo, a, b, texto, vence, diferenca });
  return [
    linha('Classe', ORDEM_CLASSE.indexOf(x.classe), ORDEM_CLASSE.indexOf(y.classe), n => n > 0 ? ORDEM_CLASSE[n] : '—', true, false),
    linha('Estrelas', x.estrelas, y.estrelas, n => n ? '★'.repeat(n) : '—'),
    linha('Rank', x.rank, y.rank),
    linha('Velocidade (km/h)', x.atributos.velocidade, y.atributos.velocidade),
    linha('Aceleração', x.atributos.aceleracao, y.atributos.aceleracao),
    linha('Controle', x.atributos.controle, y.atributos.controle),
    linha('Nitro', x.atributos.nitro, y.atributos.nitro),
    linha('Rank máximo', x.rankMax, y.rankMax),
    /* custo e blueprints não têm "melhor": só mostram se são diferentes */
    linha('Blueprints até o máximo', x.pecasTotal, y.pecasTotal, num, false),
    linha('Custo até o máximo (créditos)', x.evolucao?.custos.total ?? 0, y.evolucao?.custos.total ?? 0, num, false),
  ];
}

export const quemVence = (l: LinhaComparacao): 'a' | 'b' | null =>
  l.vence && l.a > 0 && l.b > 0 && l.a !== l.b ? (l.a > l.b ? 'a' : 'b') : null;

function Comparacao({ a, b }: { a: string; b: string }) {
  const { carros } = useDados();
  const x = carros.find(c => c.id === a), y = carros.find(c => c.id === b);
  if (!x || !y) return null;
  const linhas = linhasDaComparacao(x, y);
  const vitoriasX = linhas.filter(l => quemVence(l) === 'a').length;
  const vitoriasY = linhas.filter(l => quemVence(l) === 'b').length;
  return (
    <>
      <h1 className="disp titulo-folha">Comparar carros</h1>
      <div className="comp">
        <div className="comp-cab">
          <span />
          {[x, y].map(c => <div key={c.id}><div className="th"><CapaCarro c={c} /></div><h4>{c.nome}</h4></div>)}
        </div>
        {linhas.map(l => {
          const v = quemVence(l);
          const dif = l.a > 0 && l.b > 0 && l.a !== l.b;
          const celula = (lado: 'a' | 'b') => {
            const valor = l[lado], outro = l[lado === 'a' ? 'b' : 'a'];
            return <b className={v === lado ? 'melhor' : ''}>{l.texto(valor)}{v === lado && l.diferenca && <small>+{ou(valor - outro)}</small>}</b>;
          };
          return <div key={l.rotulo} className={`comp-linha ${dif ? 'dif' : ''}`}><span>{l.rotulo}</span>{celula('a')}{celula('b')}</div>;
        })}
      </div>
      <p className="fas">
        {vitoriasX === vitoriasY
          ? `Empate nos itens comparáveis: ${vitoriasX} para cada.`
          : `${vitoriasX > vitoriasY ? x.nome : y.nome} leva a melhor: ${Math.max(vitoriasX, vitoriasY)} itens contra ${Math.min(vitoriasX, vitoriasY)}.`}
        {' '}Em verde, o maior valor; “—” é dado que a fonte ainda não traz. Atributos no nível informado pela wiki.
      </p>
      <AvisoFas />
    </>
  );
}

export const compararCarros = (a: string, b: string) => abrirFolha(<Comparacao a={a} b={b} />);

interface Escolha { escolhido: boolean; aoEscolher: () => void }

export function CartaoCarro({ c, escolha, destaque }: { c: Carro; escolha?: Escolha; destaque?: string }) {
  const banco = useDados();
  const interessado = marcado('carros', c.id, banco), meu = tenho(c.id, banco);
  return (
    <button className={`card car ${escolha?.escolhido ? 'escolhido' : ''}`} data-acao="verCarro" aria-pressed={escolha?.escolhido} onClick={escolha?.aoEscolher ?? (() => verCarro(c.id))}>
      <div className="th">
        <CapaCarro c={c} />
        <span className="cls" style={{ background: CLASSES[c.classe] }}>{c.classe}</span>
        {escolha?.escolhido ? <span className="own">Escolhido</span> : meu ? <span className="own">Tenho</span> : interessado ? <span className="own">Interesse</span> : c.novo && <span className="own novo">Novo</span>}
        <span className="emb-canto"><Emblema marca={marcaDe(c.nome)} tamanho={26} /></span>
      </div>
      <h4>{c.nome}</h4>
      <span className="st"><Estrelas n={c.estrelas} /></span>
      <span className="rk"><span>Rank {ou(c.rank)}</span><span>{destaque ?? ou(c.atributos.velocidade, ' km/h')}</span></span>
    </button>
  );
}

export function Carros() {
  const banco = useDados();
  const { carros, eventos } = banco;
  const marcados = new Set(interesses(banco).carros), garagem = new Set(interesses(banco).tenho);
  const temporada = config('temporada', banco)?.nome;
  const [filtros, setFiltros] = useLembrado<Filtros>('carros.filtros', FILTROS_PADRAO);
  const mudar = (parte: Partial<Filtros>) => setFiltros({ ...filtros, ...parte });
  const busca = useDeferredValue(filtros.busca);
  /* Modo comparar: o toque escolhe o carro em vez de abrir a ficha. Ao escolher o segundo, a comparação abre. */
  const [comparando, setComparando] = useState(false);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const escolher = (id: string) => {
    const novos = escolhidos.includes(id) ? escolhidos.filter(x => x !== id) : [...escolhidos.slice(-1), id];
    setEscolhidos(novos);
    if (novos.length === 2) compararCarros(novos[0], novos[1]);
  };
  const alternarComparar = () => { setComparando(!comparando); setEscolhidos([]); };
  const nomeDe = (id: string) => carros.find(c => c.id === id)?.nome ?? '';

  /* Tudo o que só muda quando os dados mudam */
  const base = useMemo(() => {
    const indices = calcularIndices(carros);
    const porEstrela: Record<number, number> = {};
    carros.forEach(c => { if (c.estrelas) porEstrela[c.estrelas] = (porEstrela[c.estrelas] ?? 0) + 1; });
    return {
      indices, melhores: melhoresPorClasse(carros, indices), marcas: marcasDe(carros), porEstrela,
      rankTopo: Math.ceil(Math.max(0, ...carros.map(c => c.rank)) / 50) * 50,
      velocidadeTopo: Math.ceil(Math.max(0, ...carros.map(c => c.atributos.velocidade)) / 10) * 10,
    };
  }, [carros]);
  const daTemporada = useMemo(() => carrosDaTemporada(eventos, temporada), [eventos, temporada]);

  const contexto: Contexto = { indices: base.indices, melhores: base.melhores, daTemporada, interesses: marcados, garagem };
  const lista = filtrar(carros, { ...filtros, busca }, contexto);

  return (
    <>
      <div className="cab">
        <div><h1 className="disp ptitle">Carros</h1><p className="psub" id="cSub">{marcados.size} de {carros.length} com interesse · {garagem.size} na garagem</p></div>
      </div>
      <PainelBusca f={filtros} mudar={mudar} achados={lista.length} total={carros.length} marcas={base.marcas} porEstrela={base.porEstrela}
        rankTopo={base.rankTopo} velocidadeTopo={base.velocidadeTopo} temporada={temporada} comparando={comparando} alternarComparar={alternarComparar} />
      {comparando && <p className="fas" role="status">
        {escolhidos.length === 0 ? 'Toque em dois carros para compará-los.' : `Escolhido: ${nomeDe(escolhidos[0])}. Toque em outro carro para comparar.`}
      </p>}
      <div id="fas">{carros.some(c => c.fonte === 'wiki') && <AvisoFas />}</div>
      <div className="cars" id="cars">
        {lista.map(c => <CartaoCarro key={c.id} c={c} destaque={textoDaOrdem(c, filtros.ordem, contexto)}
          escolha={comparando ? { escolhido: escolhidos.includes(c.id), aoEscolher: () => escolher(c.id) } : undefined} />)}
        {lista.length === 0 &&
          <div className="cheia">
            <Vazio texto={!carros.length ? 'Nenhum carro carregado. Toque em Atualizar dados no menu.' : filtrosAtivos(filtros) || busca.trim() ? 'Nenhum carro com esses filtros. Tire algum filtro para ver mais.' : 'Nenhum carro encontrado.'} />
          </div>}
      </div>
    </>
  );
}
