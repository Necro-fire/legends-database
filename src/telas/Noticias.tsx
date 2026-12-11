/* Tela de Notícias: filtro por categoria, interesse e ficha (só leitura) */
import { CATEGORIAS } from '../lib/modelos';
import { alternarInteresse, marcado } from '../lib/interesses';
import { data, fotoDe, haQuanto, mensagem, urlSegura } from '../lib/util';
import type { Categoria, Noticia } from '../lib/tipos';
import { abrirFolha, avisar, useAgora, useDados, useLembrado } from '../componentes/ui';
import { CapaPadrao, IconeMarcador, IconeRelogio, Imagem, Selo, Vazio, tocavel, type NomeCapa } from '../componentes/Pecas';
import { BotaoInteresse } from '../componentes/Interesse';

/* Uma imagem fixa por categoria */
const CAPA_DA_CATEGORIA: Record<Categoria, NomeCapa> = { Atualizações: 'cidade', Eventos: 'corrida', Carros: 'classeS', Comunidade: 'comunidade', Guias: 'guias' };

export const recentes = (noticias: Noticia[]) => [...noticias].sort((a, b) => data(b.data).getTime() - data(a.data).getTime());

export function CartaoNoticia({ n }: { n: Noticia }) {
  const interessado = marcado('noticias', n.id, useDados());
  return (
    <article className="card nw toque" data-acao="verNoticia" {...tocavel(() => verNoticia(n.id))}>
      <div className="th"><Imagem src={fotoDe(n)} classe="capa" reserva={<CapaPadrao nome={CAPA_DA_CATEGORIA[n.categoria]} />} /></div>
      <div className="bd">
        <Selo texto={n.categoria} cor={CATEGORIAS[n.categoria]} />
        <h4>{n.titulo}</h4>
        {n.resumo && <p className="corte">{n.resumo}</p>}
        <div className="meta">
          <IconeRelogio /><span>{n.fonte ? n.fonte + ' · ' : ''}{haQuanto(data(n.data))}</span>
          <button className="save" aria-pressed={interessado} aria-label={interessado ? 'Tirar de interesse' : 'Marcar interesse'} onClick={e => {
            e.stopPropagation();
            alternarInteresse('noticias', n.id).catch(f => avisar(mensagem(f)));
          }}><IconeMarcador cheio={interessado} /></button>
        </div>
      </div>
    </article>
  );
}

function FichaNoticia({ id }: { id: string }) {
  const n = useDados().noticias.find(x => x.id === id);
  if (!n) return null;
  const url = urlSegura(n.url);
  return (
    <>
      <div className="th"><Imagem src={fotoDe(n)} classe="capa" reserva={<CapaPadrao nome={CAPA_DA_CATEGORIA[n.categoria]} />} /></div>
      <Selo texto={n.categoria} cor={CATEGORIAS[n.categoria]} />
      <h1 className="disp titulo-folha">{n.titulo}</h1>
      <p className="mut">{n.fonte ? n.fonte + ' · ' : ''}{haQuanto(data(n.data))}</p>
      {n.resumo && <p className="texto">{n.resumo}</p>}
      {url && <a className="btn largo" href={url} target="_blank" rel="noopener noreferrer">Abrir a fonte</a>}
      <BotaoInteresse tipo="noticias" id={n.id} />
    </>
  );
}

const verNoticia = (id: string) => abrirFolha(<FichaNoticia id={id} />);

type Filtro = Categoria | 'Todas' | 'Interesse';

export function Noticias() {
  const banco = useDados();
  const { noticias } = banco;
  useAgora(60000);
  const [filtro, setFiltro] = useLembrado<Filtro>('noticias', 'Todas');
  const lista = recentes(noticias).filter(n => filtro === 'Todas' || (filtro === 'Interesse' ? marcado('noticias', n.id, banco) : n.categoria === filtro));
  const total = noticias.length;

  return (
    <>
      <div className="cab">
        <div><h1 className="disp ptitle">Notícias</h1><p className="psub" id="nSub">{total === 1 ? '1 notícia' : `${total} notícias`}</p></div>
      </div>
      <div className="chips" id="nChips">
        {(['Todas', ...Object.keys(CATEGORIAS), 'Interesse'] as Filtro[]).map(x =>
          <button key={x} className="f" aria-pressed={x === filtro} data-v={x} onClick={() => setFiltro(x)}>{x}</button>)}
      </div>
      <div className="list mt-1.5" id="news">
        {lista.map(n => <CartaoNoticia key={n.id} n={n} />)}
        {lista.length === 0 &&
          <Vazio texto={!total ? 'Nenhuma notícia carregada. Toque em Atualizar dados no menu.' : filtro === 'Interesse' ? 'Nada marcado ainda. Toque no marcador de uma notícia para acompanhar.' : 'Nenhuma notícia nessa categoria.'} />}
      </div>
    </>
  );
}
