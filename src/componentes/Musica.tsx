/* Controles da música de fundo: tocar/pausar, pular para a próxima e volume. Sem barra de tempo, de propósito. */
import { FAIXAS, alternar, definirVolume, proxima, useMusica } from '../lib/musica';

export const IconeMusica = () => <svg viewBox="0 0 24 24"><path d="M9 18V6l11-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></svg>;

export function Musica() {
  const m = useMusica();
  const faixa = FAIXAS[m.indice];
  const pct = Math.round(m.volume * 100);

  return (
    <div className="card musica">
      <b>Música de fundo</b>
      {m.semArquivos ? (
        <p className="mut">Não consegui carregar as músicas. Confira a conexão e recarregue o app.</p>
      ) : (
        <>
          <div className="musica-faixa" aria-live="polite">
            <strong>{faixa.titulo}</strong>
            <span>{faixa.artista} · {m.indice + 1} de {FAIXAS.length}</span>
            <small>Música de Kevin MacLeod (incompetech.com), licença <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.</small>
          </div>
          <div className="controles">
            <button className="btn" data-acao="musicaTocar" aria-pressed={m.tocando} onClick={alternar}>
              {m.tocando ? 'Pausar' : m.ativa ? 'Tocar' : 'Ligar música'}
            </button>
            <button className="btn sec" data-acao="musicaPular" onClick={proxima}>Próxima</button>
          </div>
          {m.ativa && !m.tocando && <p className="mut">Toque em qualquer lugar da tela para a música começar.</p>}
          <p className="mut">A música para quando você sai do app e volta sozinha quando você retorna.</p>
        </>
      )}
      <label className="volume">
        <span>Volume <b>{pct}%</b></span>
        <input type="range" min={0} max={100} step={1} value={pct} aria-label="Volume da música" onChange={e => definirVolume(Number(e.target.value) / 100)} />
      </label>
    </div>
  );
}
