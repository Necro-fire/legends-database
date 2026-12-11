/* Tela de Carros: busca, filtros, ordenação, ficha e cadastro */
import { useDeferredValue, type ReactNode } from 'react';
import { pegar, remover, salvar } from '../lib/dados';
import { CLASSES } from '../lib/modelos';
import { fotoDe, mensagem, semente } from '../lib/util';
import type { Carro, Classe, Evolucao } from '../lib/tipos';
import { abrirFolha, avisar, useDados, useLembrado } from '../componentes/ui';
import { Barra, Garagem, Imagem, Vazio } from '../componentes/Pecas';
import { Formulario } from '../componentes/Formulario';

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
const Info = ({ rotulo, children }: { rotulo: string; children: ReactNode }) =>
  <div className="row mt-1 text-[15px]"><span>{rotulo}</span><strong className="text-right text-white">{children}</strong></div>;

const Tabela = ({ colunas, linhas }: { colunas: string[]; linhas: ReactNode[][] }) =>
  <table className="tab">
    <thead><tr>{colunas.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
    <tbody>{linhas.map((l, i) => <tr key={i}>{l.map((v, j) => j ? <td key={j}>{v}</td> : <th key={j} scope="row">{v}</th>)}</tr>)}</tbody>
  </table>;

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
      {temAtributos
        ? <><Atributo rotulo="Velocidade" v={a.velocidade} max={500} /><Atributo rotulo="Aceleração" v={a.aceleracao} max={100} /><Atributo rotulo="Controle" v={a.controle} max={100} /><Atributo rotulo="Nitro" v={a.nitro} max={100} /></>
        : <p className="mut">Atributos ainda não disponíveis.</p>}
      {temAtributos && c.nivel && <p className="fas">Atributos da wiki no nível {c.nivel}.</p>}
      {c.rankMax > 0 && <Info rotulo="Rank inicial → máximo">{ou(c.rankInicial)} → {ou(c.rankMax)}</Info>}
      {c.pecasTotal > 0 && <Info rotulo="Blueprints até o máximo">{c.pecasTotal}{c.chave ? ' + chave' : ''}</Info>}
      <Info rotulo="Meus blueprints">{c.pecas || '—'}</Info>
      <Info rotulo="Na garagem">{c.tenho ? 'Sim' : 'Não'}</Info>
      {c.fonte === 'wiki' && <AvisoFas />}
      {c.fonte === 'site' && <p className="fas">Carro anunciado no site oficial; classe e atributos ainda não publicados.</p>}
      <button className="btn largo" data-acao="alternarGaragem" onClick={() => salvar('carros', { ...c, tenho: !c.tenho }).catch(f => avisar(mensagem(f)))}>
        {c.tenho ? 'Tirar da garagem' : 'Tenho este carro'}
      </button>
      <button className="btn sec largo" data-acao="editarCarro" onClick={() => editarCarro(c.id)}>Editar</button>
      {c.evolucao && <EstrelasEPecas e={c.evolucao} total={c.pecasTotal} />}
    </>
  );
}

export function editarCarro(id?: string, classe: Classe = 'D') {
  const c = pegar().carros.find(x => x.id === id);
  abrirFolha(<Formulario
    titulo={c ? 'Editar carro' : 'Novo carro'}
    valores={c ? { ...c, ...c.atributos } : { classe, estrelas: 1 }}
    campos={[
      { n: 'nome', rotulo: 'Nome', obrigatorio: true },
      { n: 'classe', rotulo: 'Classe', tipo: 'select', opcoes: Object.keys(CLASSES).map(k => [k, k === '?' ? 'Não sei' : k]), meia: true },
      { n: 'estrelas', rotulo: 'Estrelas', tipo: 'select', opcoes: [0, 1, 2, 3, 4, 5, 6].map(k => [k, k]), meia: true },
      { n: 'rank', rotulo: 'Rank', tipo: 'number', meia: true },
      { n: 'pecas', rotulo: 'Blueprints (ex.: 22/40)', meia: true },
      { n: 'velocidade', rotulo: 'Velocidade (km/h)', tipo: 'number', meia: true },
      { n: 'aceleracao', rotulo: 'Aceleração', tipo: 'number', meia: true },
      { n: 'controle', rotulo: 'Controle', tipo: 'number', meia: true },
      { n: 'nitro', rotulo: 'Nitro', tipo: 'number', meia: true },
      { n: 'tenho', rotulo: 'Tenho este carro', tipo: 'checkbox' },
      { n: 'imagem', rotulo: 'Imagem', tipo: 'imagem' },
    ]}
    aoSalvar={({ velocidade, aceleracao, controle, nitro, ...v }) =>
      salvar('carros', { ...c, ...v, atributos: { velocidade, aceleracao, controle, nitro } })}
    aoExcluir={c && (() => remover('carros', c.id))}
  />, { travada: true });
}

type Ordem = 'rank' | 'speed' | 'name' | 'new';

export function Carros() {
  const { carros } = useDados();
  const [classe, setClasse] = useLembrado<Classe | 'all'>('carros.classe', 'all');
  const [busca, setBusca] = useLembrado('carros.busca', '');
  const [soMeus, setSoMeus] = useLembrado('carros.meus', false);
  const [ordem, setOrdem] = useLembrado<Ordem>('carros.ordem', 'rank');
  const q = semAcento(useDeferredValue(busca).trim());

  const lista = carros
    .filter(c => (classe === 'all' || c.classe === classe) && (!soMeus || c.tenho) && semAcento(c.nome).includes(q))
    .sort((x, y) => ordem === 'name' ? x.nome.localeCompare(y.nome, 'pt-BR')
      : ordem === 'speed' ? y.atributos.velocidade - x.atributos.velocidade
      : ordem === 'new' ? Number(y.novo) - Number(x.novo) || y.rank - x.rank
      : y.rank - x.rank);
  const novo = () => editarCarro(undefined, classe === 'all' ? 'D' : classe);

  return (
    <>
      <div className="cab">
        <div><h1 className="disp ptitle">Carros</h1><p className="psub" id="cSub">{carros.filter(c => c.tenho).length} de {carros.length} na garagem</p></div>
        <button className="btn" data-acao="novoCarro" onClick={novo}>+ Carro</button>
      </div>
      <label className="search">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#a9a3cf" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
        <input id="q" type="search" placeholder="Buscar carro" aria-label="Buscar carro" autoComplete="off" value={busca} onInput={e => setBusca(e.currentTarget.value)} onChange={() => {}} />
      </label>
      <div className="chips mt-2.5" id="cChips">
        {[['all', 'Todas'], ...Object.keys(CLASSES).filter(c => c !== '?').map(c => [c, 'Classe ' + c])].map(([v, l]) =>
          <button key={v} className="f" aria-pressed={v === classe} data-v={v} onClick={() => setClasse(v as Classe | 'all')}>{l}</button>)}
      </div>
      <div className="tools">
        <label className="tog"><input type="checkbox" id="mine" checked={soMeus} onChange={e => setSoMeus(e.target.checked)} /> Só os que tenho</label>
        <select id="sort" aria-label="Ordenar" value={ordem} onChange={e => setOrdem(e.target.value as Ordem)}>
          <option value="rank">Maior rank</option><option value="speed">Velocidade</option><option value="name">Nome</option><option value="new">Novos primeiro</option>
        </select>
      </div>
      <div id="fas">{carros.some(c => c.fonte === 'wiki') && <AvisoFas />}</div>
      <div className="cars" id="cars">
        {lista.map(c => (
          <button key={c.id} className="card car" data-acao="verCarro" onClick={() => abrirFolha(<FichaCarro id={c.id} />)}>
            <div className="th">
              <CapaCarro c={c} />
              <span className="cls" style={{ background: CLASSES[c.classe] }}>{c.classe}</span>
              {c.tenho ? <span className="own">Na garagem</span> : c.novo && <span className="own novo">Novo</span>}
            </div>
            <h4>{c.nome}</h4>
            <span className="st"><Estrelas n={c.estrelas} /></span>
            <span className="rk"><span>Rank {ou(c.rank)}</span><span>{ou(c.atributos.velocidade, ' km/h')}</span></span>
          </button>
        ))}
        {lista.length === 0 &&
          <div className="cheia">
            <Vazio texto={carros.length ? 'Nenhum carro encontrado.' : 'Sua garagem está vazia.'}>
              {!carros.length && <button className="btn" data-acao="novoCarro" onClick={novo}>Cadastrar carro</button>}
            </Vazio>
          </div>}
      </div>
    </>
  );
}
