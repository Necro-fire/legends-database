/* Botão de interesse: marca ou desmarca um evento, carro ou notícia para receber avisos */
import { alternarInteresse, marcado, type TipoInteresse } from '../lib/interesses';
import { mensagem } from '../lib/util';
import { avisar, useDados } from './ui';

export function BotaoInteresse({ tipo, id }: { tipo: TipoInteresse; id: string }) {
  const interessado = marcado(tipo, id, useDados());
  return (
    <button className={`btn largo ${interessado ? 'sec' : ''}`} aria-pressed={interessado}
      onClick={() => alternarInteresse(tipo, id).catch(f => avisar(mensagem(f)))}>
      {interessado ? 'Tirar de interesse' : 'Marcar interesse'}
    </button>
  );
}
