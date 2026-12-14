/* Tela Interesses: o que o dono marcou, as categorias de notícia que geram aviso e o estado dos avisos */
import { useState } from 'react';
import { config, salvar } from '../lib/dados';
import { CATEGORIAS } from '../lib/modelos';
import { alternarCategoria, interesses } from '../lib/interesses';
import { verificarAvisos } from '../lib/avisos';
import { data, mensagem } from '../lib/util';
import { avisar, useAgora, useDados } from '../componentes/ui';
import { CartaoCarro } from './Carros';
import { Linha } from './Eventos';
import { CartaoNoticia, recentes } from './Noticias';

const Titulo = ({ texto, quantos }: { texto: string; quantos?: number }) =>
  <h2 className="disp">{texto}<span className="ln" />{quantos !== undefined && <small>{quantos}</small>}</h2>;

function Avisos() {
  const opcoes = config('avisos', useDados());
  const ativo = Boolean(opcoes?.ativo) && typeof Notification !== 'undefined' && Notification.permission === 'granted';
  const [erro, setErro] = useState('');

  async function alternar() {
    setErro('');
    /* Ao ligar, começa com a fila vazia: não manda de uma vez o que aconteceu antes */
    const base = { id: 'avisos' as const, enviados: opcoes?.enviados ?? [], fila: [] };
    try {
      if (ativo) { await salvar('config', { ...base, ativo: false }); return; }
      if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) return setErro('Este navegador não tem notificações.');
      if (await Notification.requestPermission() !== 'granted') return setErro('A permissão foi negada. Libere nas configurações do site no Chrome.');
      await salvar('config', { ...base, ativo: true });
      const registro = await navigator.serviceWorker.ready;
      try { await (registro as any).periodicSync?.register('avisos', { minInterval: 12 * 36e5 }); }
      catch { /* o Android só concede a apps instalados */ }
      await verificarAvisos(registro);
    } catch (f) { setErro(mensagem(f)); }
  }

  return (
    <div className="card avisos">
      <b>{ativo ? 'Avisos ligados' : 'Avisos desligados'}</b>
      <button className="btn sec largo" aria-pressed={ativo} onClick={alternar}>{ativo ? 'Desligar avisos' : 'Ligar avisos'}</button>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <p className="mut">
        Avisa quando um evento marcado está a menos de 24 h de começar ou de terminar, quando ele começa e quando termina,
        quando um carro marcado muda, e quando sai notícia nova das categorias escolhidas. Com o app aberto o aviso sai na hora; fechado, depende de o Android acordá-lo.
      </p>
    </div>
  );
}

export function Interesses() {
  const banco = useDados();
  const agora = useAgora(30000);
  const i = interesses(banco);
  const eventos = banco.eventos.filter(e => i.eventos.includes(e.id)).sort((x, y) => data(x.inicio).getTime() - data(y.inicio).getTime());
  const carros = banco.carros.filter(c => i.carros.includes(c.id)).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
  const noticias = recentes(banco.noticias).filter(n => i.noticias.includes(n.id));
  const garagem = banco.carros.filter(c => i.tenho.includes(c.id)).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));

  return (
    <>
      <h1 className="disp ptitle">Interesses</h1>
      <p className="psub">Marque eventos, carros e notícias. Os avisos saem daqui.</p>
      <Avisos />

      <Titulo texto="Avisar de notícias de" />
      <div className="chips" id="iChips">
        {Object.keys(CATEGORIAS).map(c =>
          <button key={c} className="f" aria-pressed={i.categorias.includes(c)} onClick={() => alternarCategoria(c).catch(f => avisar(mensagem(f)))}>{c}</button>)}
      </div>

      <Titulo texto="Eventos" quantos={eventos.length} />
      {eventos.length
        ? <div className="list">{eventos.map(e => <Linha key={e.id} e={e} agora={agora} />)}</div>
        : <p className="mut">Nenhum evento marcado. Abra um evento e toque em Marcar interesse.</p>}

      <Titulo texto="Carros" quantos={carros.length} />
      {carros.length
        ? <div className="cars">{carros.map(c => <CartaoCarro key={c.id} c={c} />)}</div>
        : <p className="mut">Nenhum carro marcado.</p>}

      <Titulo texto="Carros que tenho" quantos={garagem.length} />
      {garagem.length
        ? <div className="cars">{garagem.map(c => <CartaoCarro key={c.id} c={c} />)}</div>
        : <p className="mut">Nenhum carro na garagem. Abra um carro e toque em Tenho este carro.</p>}

      <Titulo texto="Notícias" quantos={noticias.length} />
      {noticias.length
        ? <div className="list">{noticias.map(n => <CartaoNoticia key={n.id} n={n} />)}</div>
        : <p className="mut">Nenhuma notícia marcada.</p>}
    </>
  );
}
