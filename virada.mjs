// Horário em que os eventos começam e terminam, em horário de Brasília (UTC-3, sem horário de verão).
// Fonte: Asphalt Wiki, página "Timer" e modelo "Event start" (Asphalt 9 / Legends):
//   - eventos com "loot", "exclusive", "heist", "weekly competition" ou "class A/B/C/D/S cup" no nome viram às 0:00 UTC = 21h em Brasília;
//   - todos os outros (Special Event, Spotlight, Starway, Car Hunt, Grand Prix, TLE...) viram às 9:00 UTC = 6h em Brasília.
// O calendário do site traz só datas; a data final é o dia da troca (a próxima etapa começa nela, como na tabela de Car Hunts).
const UM_DIA = 864e5;
const BRASILIA = -3;

const ZERO_UTC = /\b(loot|exclusive|heist|weekly competition|class [abcds] cup)\b/i;
export const horaUtcDaVirada = nome => ZERO_UTC.test(nome) ? 0 : 9;

const soma = (dia, n) => new Date(Date.parse(`${dia}T00:00:00Z`) + n * UM_DIA).toISOString().slice(0, 10);

/* "AAAA-MM-DD" (data UTC) + hora UTC da virada -> "AAAA-MM-DDTHH:mm" em Brasília */
export function emBrasilia(dia, horaUtc) {
  const t = new Date(Date.parse(`${dia}T00:00:00Z`) + (horaUtc + BRASILIA) * 36e5);
  return t.toISOString().slice(0, 16);
}

/* Início e fim em Brasília de um evento que vai da data `de` até a data de troca `ate` (as duas são datas UTC) */
export function janelaDoEvento(nome, de, ate) {
  const h = horaUtcDaVirada(nome);
  return { inicio: emBrasilia(de, h), fim: emBrasilia(ate <= de ? soma(de, 1) : ate, h) };
}
export const diaSeguinte = dia => soma(dia, 1);
