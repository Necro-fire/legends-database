/* Tela de Notícias: filtro, salvar, ficha e cadastro */
import { pegar, remover, salvar } from '../lib/dados';
import { CATEGORIAS } from '../lib/modelos';
import { data, fotoDe, haQuanto, mensagem, paraCampo, urlSegura } from '../lib/util';
import type { Categoria, Noticia } from '../lib/tipos';
import { abrirFolha, avisar, useAgora, useDados, useLembrado } from '../componentes/ui';
import { CapaPadrao, IconeMarcador, IconeRelogio, Imagem, Selo, Vazio, tocavel, type NomeCapa } from '../componentes/Pecas';
import { Formulario } from '../componentes/Formulario';

/* Uma imagem fixa por categoria */
const CAPA_DA_CATEGORIA: Record<Categoria, NomeCapa> = { Atualizações: 'cidade', Eventos: 'corrida', Carros: 'classeS', Comunidade: 'comunidade', Guias: 'guias' };

export const recentes = (noticias: Noticia[]) => [...noticias].sort((a, b) => data(b.data).getTime() - data(a.data).getTime());

export function CartaoNoticia({ n }: { n: Noticia }) {
  return (
    <article className="card nw toque" data-acao="verNoticia" {...tocavel(() => verNoticia(n.id))}>
      <div className="th"><Imagem src={fotoDe(n)} classe="capa" reserva={<CapaPadrao nome={CAPA_DA_CATEGORIA[n.categoria]} />} /></div>
      <div className="bd">
        <Selo texto={n.categoria} cor={CATEGORIAS[n.categoria]} />
        <h4>{n.titulo}</h4>
        {n.resumo && <p className="corte">{n.resumo}</p>}
        <div className="meta">
          <IconeRelogio /><span>{n.fonte ? n.fonte + ' · ' : ''}{haQuanto(data(n.data))}</span>
          <button className="save" aria-pressed={n.salva} aria-label="Salvar" onClick={e => {
            e.stopPropagation();
            salvar('noticias', { ...n, salva: !n.salva }).catch(f => avisar(mensagem(f)));
          }}><IconeMarcador cheio={n.salva} /></button>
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
      <button className="btn sec largo" data-acao="editarNoticia" onClick={() => editarNoticia(n.id)}>Editar</button>
    </>
  );
}

const verNoticia = (id: string) => abrirFolha(<FichaNoticia id={id} />);

export function editarNoticia(id?: string, categoria: Categoria = 'Atualizações') {
  const n = pegar().noticias.find(x => x.id === id);
  abrirFolha(<Formulario
    titulo={n ? 'Editar notícia' : 'Nova notícia'}
    valores={n ?? { data: paraCampo(new Date()), categoria }}
    campos={[
      { n: 'titulo', rotulo: 'Título', obrigatorio: true },
      { n: 'resumo', rotulo: 'Resumo', tipo: 'textarea' },
      { n: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: Object.keys(CATEGORIAS).map(c => [c, c]) },
      { n: 'data', rotulo: 'Data', tipo: 'datetime-local', obrigatorio: true },
      { n: 'fonte', rotulo: 'Fonte' },
      { n: 'url', rotulo: 'Link (https://…)', tipo: 'url' },
    ]}
    aoSalvar={v => salvar('noticias', { ...n, ...v })}
    aoExcluir={n && (() => remover('noticias', n.id))}
  />, { travada: true });
}

type Filtro = Categoria | 'Todas' | 'Salvas';

export function Noticias() {
  const { noticias } = useDados();
  useAgora(60000);
  const [filtro, setFiltro] = useLembrado<Filtro>('noticias', 'Todas');
  const lista = recentes(noticias).filter(n => filtro === 'Todas' || (filtro === 'Salvas' ? n.salva : n.categoria === filtro));
  const total = noticias.length;
  const nova = () => editarNoticia(undefined, filtro === 'Todas' || filtro === 'Salvas' ? 'Atualizações' : filtro);

  return (
    <>
      <div className="cab">
        <div><h1 className="disp ptitle">Notícias</h1><p className="psub" id="nSub">{total === 1 ? '1 notícia' : `${total} notícias`}</p></div>
        <button className="btn" data-acao="novaNoticia" onClick={nova}>+ Notícia</button>
      </div>
      <div className="chips" id="nChips">
        {(['Todas', ...Object.keys(CATEGORIAS), 'Salvas'] as Filtro[]).map(x =>
          <button key={x} className="f" aria-pressed={x === filtro} data-v={x} onClick={() => setFiltro(x)}>{x}</button>)}
      </div>
      <div className="list mt-1.5" id="news">
        {lista.map(n => <CartaoNoticia key={n.id} n={n} />)}
        {lista.length === 0 &&
          <Vazio texto={!total ? 'Nenhuma notícia cadastrada ainda.' : filtro === 'Salvas' ? 'Nada salvo ainda. Toque no marcador de uma notícia para guardar.' : 'Nenhuma notícia nessa categoria.'}>
            {!total && <button className="btn" data-acao="novaNoticia" onClick={nova}>Cadastrar notícia</button>}
          </Vazio>}
      </div>
    </>
  );
}
