/* Emblema da marca do carro. Se existir o arquivo public/marcas/<marca>.svg (ou .png), a logo cobre o monograma;
   senão, fica o monograma colorido. O app não traz logos de terceiros no código: quem coloca os arquivos é o dono. */
import { useState } from 'react';
import { corDaMarca, monograma, slugDaMarca } from '../lib/marcas';

const EXTENSOES = ['svg', 'png'] as const;
/* Marcas cujo arquivo já se soube que não existe: não tenta de novo na mesma sessão */
const semArquivo = new Set<string>();

export function Emblema({ marca, tamanho = 28 }: { marca: string; tamanho?: number }) {
  const slug = slugDaMarca(marca);
  const [tentativa, setTentativa] = useState(semArquivo.has(slug) ? EXTENSOES.length : 0);
  const [carregou, setCarregou] = useState(false);
  return (
    <span className="emb" role="img" aria-label={marca}
      style={{ width: tamanho, height: tamanho, fontSize: Math.round(tamanho * .38), ['--c' as string]: corDaMarca(slug) }}>
      {!carregou && monograma(marca)}
      {tentativa < EXTENSOES.length &&
        <img key={tentativa} className={carregou ? 'ok' : ''} src={`marcas/${slug}.${EXTENSOES[tentativa]}`} alt="" loading="lazy" decoding="async"
          onLoad={() => setCarregou(true)}
          onError={() => { if (tentativa + 1 >= EXTENSOES.length) semArquivo.add(slug); setTentativa(tentativa + 1); }} />}
    </span>
  );
}
