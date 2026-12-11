/* Casca do app: cabeçalho, tela atual, navegação, gaveta e aviso rápido */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { abrirFolha, fecharFolha, folha, toast, useHash } from './componentes/ui';
import { DefinicoesSvg } from './componentes/Pecas';
import { Inicio } from './telas/Inicio';
import { Noticias } from './telas/Noticias';
import { Eventos } from './telas/Eventos';
import { Carros } from './telas/Carros';
import { Interesses } from './telas/Interesses';
import { Menu } from './telas/Menu';
import { IconeMusica, Musica } from './componentes/Musica';
import { iniciarMusica, useMusica } from './lib/musica';
import { Abertura } from './componentes/Abertura';
import { aplicarAtualizacao, useNovaVersao } from './lib/atualizacao';

const TELAS = [
  { id: 'inicio', nome: 'Início', Tela: Inicio, icone: <path d="M3 11 12 4l9 7v9h-6v-6H9v6H3z" /> },
  { id: 'noticias', nome: 'Notícias', Tela: Noticias, icone: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 9h8M8 13h8M8 17h5" /></> },
  { id: 'eventos', nome: 'Eventos', Tela: Eventos, icone: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></> },
  { id: 'carros', nome: 'Carros', Tela: Carros, icone: <><path d="M3 15l2-5c.5-1.3 1.5-2 3-2h8c1.5 0 2.5.7 3 2l2 5v3H3z" /><circle cx="7.5" cy="18" r="1.5" /><circle cx="16.5" cy="18" r="1.5" /></> },
  { id: 'interesses', nome: 'Interesses', Tela: Interesses, icone: <path d="M6 3h12v18l-6-4-6 4z" /> },
];

function Gaveta() {
  const aberta = folha.usar();
  const caixa = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (caixa.current) caixa.current.scrollTop = 0; }, [aberta?.chave]);
  return (
    <div className={`sheet ${aberta ? 'on' : ''}`} id="folha" onClick={e => { if (e.target === e.currentTarget && !aberta?.travada) fecharFolha(); }}>
      <div className="in" role="dialog" aria-modal="true" ref={caixa}>
        <button className="x" id="fecharFolha" aria-label="Fechar" onClick={fecharFolha}>×</button>
        <div id="folhaCorpo" key={aberta?.chave}>{aberta?.conteudo}</div>
      </div>
    </div>
  );
}

/* Aparece sozinho quando uma versão nova do app já foi baixada */
function AvisoAtualizacao() {
  if (!useNovaVersao()) return null;
  return (
    <div className="atualizacao" role="status">
      <span>Nova versão do app disponível.</span>
      <button className="btn" data-acao="atualizarApp" onClick={aplicarAtualizacao}>Atualizar</button>
    </div>
  );
}

function AvisoRapido() {
  const { texto, visivel } = toast.usar();
  return <div id="aviso" role="status" className={visivel ? 'on' : ''}>{texto}</div>;
}

export function App() {
  const hash = useHash();
  const atual = TELAS.find(t => t.id === hash) ?? TELAS[0];
  const principal = useRef<HTMLElement>(null);
  const musica = useMusica();

  useEffect(() => {
    fecharFolha();
    if (principal.current) principal.current.scrollTop = 0;
  }, [atual.id]);

  const buscar = () => {
    location.hash = 'carros';
    setTimeout(() => document.querySelector<HTMLInputElement>('#q')?.focus(), 50);
  };

  return (
    <div className="stage">
      <div className="app">
        <header>
          <button className="ib" aria-label="Menu" data-acao="menu" onClick={() => abrirFolha(<Menu />)}><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg></button>
          <div className="logo disp"><b>LEGENDS</b><span>DATABASE</span></div>
          <div className="dir">
            <button className={`ib ${musica.tocando ? 'som' : ''}`} aria-label="Música de fundo" data-acao="musica" onClick={() => abrirFolha(<><h1 className="disp titulo-folha">Música</h1><Musica /></>)}><IconeMusica /></button>
            <button className="ib" aria-label="Buscar carro" data-acao="buscar" onClick={buscar}><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg></button>
          </div>
        </header>
        <AvisoAtualizacao />
        <main id="main" ref={principal}>
          <section key={atual.id} className="view on" id={'v-' + atual.id}><atual.Tela /></section>
        </main>
        <nav id="nav">
          {TELAS.map(t => (
            <a key={t.id} href={'#' + t.id} data-v={t.id} className={t === atual ? 'on' : ''} aria-current={t === atual ? 'page' : undefined}>
              <svg viewBox="0 0 24 24">{t.icone}</svg>{t.nome}
            </a>
          ))}
        </nav>
        <Gaveta />
        <AvisoRapido />
        <Abertura onFim={iniciarMusica} />
      </div>
      <DefinicoesSvg />
    </div>
  );
}
