/* Recompensas por estágio de um evento, como a Asphalt Wiki publica (só leitura) */
import type { FaseRecompensa, PacoteDoEvento, Recompensas } from '../lib/tipos';
import { Info } from './Pecas';

const WIKI = 'https://asphalt.fandom.com/';

function Fase({ f, aberta }: { f: FaseRecompensa; aberta: boolean }) {
  const bp = f.somar ? f.linhas.reduce((s, l) => s + l.bp, 0) : 0;
  const epicas = f.somar ? f.linhas.reduce((s, l) => s + l.epicas, 0) : 0;
  return (
    <details className="fase" open={aberta}>
      <summary><h2 className="disp">{f.nome || 'Recompensas'}</h2></summary>
      {f.detalhe && <p className="fas">{f.detalhe}</p>}
      <ul className="recomp">
        {f.linhas.map((l, i) =>
          <li key={i}>
            <div className="rq"><span>{l.quando}</span>{l.vezes > 0 && <b>{l.vezes} {l.vezes === 1 ? 'vez' : 'vezes'}</b>}</div>
            <p className="premio">{l.premio.split(' + ').map((x, j) => <span key={j}>{x}</span>)}</p>
            {l.nota && <small>{l.nota}</small>}
          </li>)}
      </ul>
      {bp > 0 && <Info rotulo="Blueprints possíveis aqui">{bp}</Info>}
      {epicas > 0 && <Info rotulo="Peças épicas possíveis aqui">{epicas}</Info>}
    </details>
  );
}

/* Valores longos ficam um por linha, sob o rótulo, em vez de espremidos ao lado dele */
function Lista({ rotulo, itens }: { rotulo: string; itens: string[] }) {
  if (!itens.length) return null;
  return (
    <div className="plista">
      <span>{rotulo}</span>
      <ul>{itens.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}

function Pacote({ p }: { p: PacoteDoEvento }) {
  return (
    <div className="pacote">
      <strong>{p.nome}</strong>
      {p.carros && <p className="fas">Carros: {p.carros}</p>}
      <Lista rotulo="Custo" itens={p.custo} />
      <Lista rotulo="Blueprints" itens={p.blueprints} />
      <Info rotulo="Taxa de drop dos blueprints do carro">{p.taxa.toLocaleString('pt-BR')}%</Info>
    </div>
  );
}

export function RecompensasDoEvento({ r }: { r: Recompensas }) {
  return (
    <>
      {r.fases.map((f, i) => <Fase key={i} f={f} aberta={r.fases.length <= 2} />)}
      {r.pacotes.length > 0 && <>
        <h2 className="disp">Pacotes à venda</h2>
        {r.pacotes.map(p => <Pacote key={p.nome} p={p} />)}
      </>}
      <p className="fas">
        Recompensas segundo a <a href={WIKI} target="_blank" rel="noopener noreferrer">Asphalt Wiki</a> (fãs, CC BY-SA). A wiki não publica porcentagem de sorteio por estágio:
        mostra o que cada condição dá e quantas vezes. A única taxa de drop publicada é a dos pacotes acima, quando existem. Algumas condições ficam no texto original, em inglês.
      </p>
    </>
  );
}
