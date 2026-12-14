/* Botão de interesse: marca ou desmarca um evento, carro ou notícia para receber avisos */
import { alternarInteresse, alternarTenho, marcado, tenho, type TipoInteresse } from '../lib/interesses';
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

/* "Tenho este carro": serve para mostrar, na ficha de um evento, quais carros exigidos ainda faltam */
export function BotaoTenho({ id }: { id: string }) {
  const tem = tenho(id, useDados());
  return (
    <button className={`btn largo ${tem ? 'sec' : ''}`} aria-pressed={tem} data-acao="tenho"
      onClick={() => alternarTenho(id).catch(f => avisar(mensagem(f)))}>
      {tem ? 'Tirar da minha garagem' : 'Tenho este carro'}
    </button>
  );
}
