/* Tela Início: banners, contagem regressiva, eventos que terminam em breve e notícias */
import { useRef, useState, type CSSProperties } from 'react';
import { TIPOS } from '../lib/modelos';
import { D, H, data, fotoDe, restante } from '../lib/util';
import type { Evento, TipoEvento } from '../lib/tipos';
import { useAgora, useDados } from '../componentes/ui';
import { Barra, Capa, CapaPadrao, Imagem, Selo, SeloTipo, Vazio, tocavel } from '../componentes/Pecas';
import { CAPA_DO_TIPO, editarEvento, situacao, verEvento } from './Eventos';
import { CartaoNoticia, editarNoticia, recentes } from './Noticias';

/* Quem aparece primeiro no banner quando há muita coisa rolando */
const PRIORIDADE: TipoEvento[] = ['spot', 'gp', 'esp', 'star', 'hunt', 'club', 'tle'];

function Contagem({ alvo }: { alvo: number }) {
  const ms = Math.max(0, alvo - useAgora(1000));
  const dias = Math.floor(ms / D);
  const partes: [number, string][] = [[Math.floor(ms % D / H), 'horas'], [Math.floor(ms % H / 6e4), 'min'], [Math.floor(ms % 6e4 / 1e3), 'seg']];
  if (dias) partes.unshift([dias, 'dias']);
  return <div className="cd">{partes.map(([v, l]) => <div key={l}><b>{String(v).padStart(2, '0')}</b><span>{l}</span></div>)}</div>;
}

function Banner({ e, i, agora }: { e: Evento; i: number; agora: number }) {
  const rolando = situacao(e, agora) === 'rolando';
  const alvo = data(rolando ? e.fim : e.inicio).getTime();
  const [t1, t2] = !rolando ? ['Em breve', 'prepare-se'] : i === 0 ? ['Evento especial', 'ao vivo!'] : ['Rolando', 'agora!'];
  return (
    <article className="hero">
      <Capa src={fotoDe(e)} nome={i === 0 ? 'paris' : CAPA_DO_TIPO[e.tipo]} />
      <div className="tx">
        {i === 0 ? <Selo texto="Destaque" cor="#8a22ff" /> : <SeloTipo tipo={e.tipo} />}
        <h3 className="disp">{t1}<em>{t2}</em></h3>
        <p className="corte">{e.nome}{e.notas ? '. ' + e.notas : ''}</p>
        {i === 0 ? <Contagem alvo={alvo} /> : <p className="prazo">{rolando ? 'Termina' : 'Começa'} em {restante(alvo - agora)}</p>}
        <button className="cta" data-acao="verEvento" onClick={() => verEvento(e.id)}><span>Saiba mais →</span></button>
      </div>
    </article>
  );
}

export function Inicio() {
  const { eventos, noticias } = useDados();
  const agora = useAgora(30000);
  const [ponto, setPonto] = useState(0);
  const trilho = useRef<HTMLDivElement>(null);

  const rolando = eventos.filter(e => situacao(e, agora) === 'rolando').sort((a, b) => data(a.fim).getTime() - data(b.fim).getTime());
  const futuros = eventos.filter(e => situacao(e, agora) === 'futuro').sort((a, b) => data(a.inicio).getTime() - data(b.inicio).getTime());
  const principais = [...rolando].sort((a, b) => PRIORIDADE.indexOf(a.tipo) - PRIORIDADE.indexOf(b.tipo));
  const destaques = [...principais, ...futuros].slice(0, 3);
  const ultimas = recentes(noticias).slice(0, 3);

  return (
    <>
      <div className="car-rail" id="rail" ref={trilho} onScroll={() => {
        const t = trilho.current!;
        setPonto(Math.round(t.scrollLeft / (t.clientWidth || 1)));
      }}>
        {destaques.map((e, i) => <Banner key={e.id} e={e} i={i} agora={agora} />)}
        {destaques.length === 0 &&
          <article className="hero">
            <CapaPadrao nome="paris" />
            <div className="tx">
              <Selo texto="Comece aqui" cor="#8a22ff" />
              <h3 className="disp">Sua temporada<em>começa já!</em></h3>
              <p>{eventos.length ? 'Nenhum evento ativo ou agendado. Cadastre o próximo.' : 'Cadastre seu primeiro evento para ver a contagem regressiva aqui.'}</p>
              <button className="cta" data-acao="novoEvento" onClick={() => editarEvento()}><span>Cadastrar evento</span></button>
            </div>
          </article>}
      </div>
      <div className="dots" id="dots">{destaques.length > 1 && destaques.map((e, i) => <i key={e.id} className={i === ponto ? 'on' : ''} />)}</div>

      <h2 className="disp">Termina em breve<span className="ln" /><small id="nAct">{rolando.length ? `${rolando.length} ${rolando.length === 1 ? 'ativo' : 'ativos'}` : ''}</small></h2>
      <div className="list" id="act">
        {rolando.slice(0, 5).map(e => (
          <div key={e.id} className={`card ev toque ${fotoDe(e) ? 'com-foto' : ''}`} style={{ '--c': TIPOS[e.tipo][1] } as CSSProperties} data-acao="verEvento" {...tocavel(() => verEvento(e.id))}>
            {fotoDe(e) && <Imagem src={fotoDe(e)} classe="mini-foto" reserva={<CapaPadrao nome={CAPA_DO_TIPO[e.tipo]} classe="mini-foto" />} />}
            <div>
              <SeloTipo tipo={e.tipo} />
              <h4>{e.nome}</h4>
              {e.notas && <p className="corte">{e.notas}</p>}
              <Barra fracao={(agora - data(e.inicio).getTime()) / (data(e.fim).getTime() - data(e.inicio).getTime())} cor={TIPOS[e.tipo][1]} />
            </div>
            <div className="left">{restante(data(e.fim).getTime() - agora)}<small>restantes</small></div>
          </div>
        ))}
        {rolando.length === 0 &&
          <Vazio texto="Nenhum evento rolando agora."><button className="btn" data-acao="novoEvento" onClick={() => editarEvento()}>Cadastrar evento</button></Vazio>}
      </div>

      <h2 className="disp">Últimas notícias<span className="ln" /><a href="#noticias">Ver todas <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></a></h2>
      <div className="list" id="todayNews">
        {ultimas.map(n => <CartaoNoticia key={n.id} n={n} />)}
        {ultimas.length === 0 &&
          <Vazio texto="Nenhuma notícia ainda."><button className="btn" data-acao="novaNoticia" onClick={() => editarNoticia()}>Cadastrar notícia</button></Vazio>}
      </div>
    </>
  );
}
