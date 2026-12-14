/* Controle do som dos botões: ligar/desligar e volume. Fica no painel de música e no Menu. */
import { definirSons, tocarSom, useSons } from '../lib/sons';

export function Sons() {
  const s = useSons();
  const pct = Math.round(s.volume * 100);
  return (
    <div className="card musica">
      <b>Sons dos botões</b>
      <label className="tog">
        <input type="checkbox" checked={s.ligado} data-sem-som={s.ligado ? "" : undefined} onChange={e => definirSons({ ligado: e.target.checked })} /> Tocar um som ao tocar nos botões
      </label>
      <label className="volume">
        <span>Volume dos sons <b>{pct}%</b></span>
        <input type="range" min={0} max={100} step={5} value={pct} disabled={!s.ligado} aria-label="Volume dos sons dos botões"
          onChange={e => definirSons({ volume: Number(e.target.value) / 100 })}
          onPointerUp={() => tocarSom('toque')} onKeyUp={() => tocarSom('toque')} />
      </label>
    </div>
  );
}
