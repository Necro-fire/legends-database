/* Formulário da gaveta, usado por todos os cadastros */
import { useRef, useState, type FormEvent } from 'react';
import { avisar, fecharFolha } from './ui';
import { imagemSegura, mensagem } from '../lib/util';

export interface Campo {
  n: string;
  rotulo: string;
  tipo?: 'text' | 'textarea' | 'select' | 'number' | 'date' | 'datetime-local' | 'url' | 'checkbox' | 'imagem';
  obrigatorio?: boolean;
  opcoes?: (string | number)[][];
  meia?: boolean;
}

/* Reduz a foto antes de guardar, para o banco e o backup não incharem */
async function reduzirImagem(arquivo: File) {
  const bmp = await createImageBitmap(arquivo);
  const escala = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * escala));
  c.height = Math.max(1, Math.round(bmp.height * escala));
  const g = c.getContext('2d')!;
  g.fillStyle = '#120d2e';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL('image/jpeg', .82);
}

function CampoImagem({ campo, inicial, ocupado, falha }: { campo: Campo; inicial: string; ocupado: (v: boolean) => void; falha: (m: string) => void }) {
  const [imagem, setImagem] = useState(imagemSegura(inicial));
  const escolher = async (entrada: HTMLInputElement) => {
    const arquivo = entrada.files?.[0];
    if (!arquivo) return;
    ocupado(true);
    try { setImagem(await reduzirImagem(arquivo)); falha(''); }
    catch { falha('Não consegui ler essa imagem. Tente um arquivo JPG ou PNG.'); }
    finally { ocupado(false); entrada.value = ''; }
  };
  return (
    <div className="campo" data-largura="inteira">
      <span>{campo.rotulo}</span>
      <div className="previa">{imagem && <img src={imagem} alt="Imagem escolhida" />}</div>
      <div className="linha-botoes">
        <label className="btn sec">Escolher imagem<input type="file" accept="image/*" data-arquivo hidden onChange={e => escolher(e.currentTarget)} /></label>
        {imagem && <button type="button" className="btn sec" onClick={() => setImagem('')}>Remover imagem</button>}
      </div>
      <input type="hidden" name={campo.n} value={imagem} />
    </div>
  );
}

interface Props {
  titulo: string;
  campos: Campo[];
  valores?: object;
  aoSalvar: (v: Record<string, any>) => unknown;
  aoExcluir?: () => unknown;
}

export function Formulario({ titulo, campos, valores = {}, aoSalvar, aoExcluir }: Props) {
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const erroRef = useRef<HTMLParagraphElement>(null);
  const v = valores as Record<string, any>;

  const falha = (m: string) => {
    setErro(m);
    if (m) requestAnimationFrame(() => erroRef.current?.scrollIntoView({ block: 'nearest' }));
  };

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const invalido = ([...form.elements] as HTMLInputElement[]).find(el => el.willValidate && !el.checkValidity());
    if (invalido) {
      invalido.focus();
      falha(`Confira o campo "${campos.find(c => c.n === invalido.name)?.rotulo ?? invalido.name}".`);
      return;
    }
    const preenchido: Record<string, any> = Object.fromEntries(new FormData(form));
    for (const c of campos) if (c.tipo === 'checkbox') preenchido[c.n] = (form.elements.namedItem(c.n) as HTMLInputElement).checked;
    setOcupado(true);
    try {
      await aoSalvar(preenchido);
      fecharFolha();
      avisar('Salvo');
    } catch (f) {
      falha(mensagem(f));
      setOcupado(false);
    }
  }

  async function excluir() {
    if (!confirmar) return setConfirmar(true);
    try {
      await aoExcluir!();
      fecharFolha();
      avisar('Excluído');
    } catch (f) { falha(mensagem(f)); }
  }

  const controle = (c: Campo) => {
    const id = 'f-' + c.n;
    const valor = v[c.n] ?? '';
    if (c.tipo === 'select')
      return <select id={id} name={c.n} defaultValue={String(valor)}>{c.opcoes!.map(([o, r]) => <option key={o} value={o}>{r}</option>)}</select>;
    if (c.tipo === 'textarea') return <textarea id={id} name={c.n} defaultValue={valor} required={c.obrigatorio} />;
    /* Campo de texto com teclado numérico: type="number" descarta valores com vírgula */
    if (c.tipo === 'number')
      return <input id={id} name={c.n} type="text" inputMode="decimal" pattern="\s*[0-9]+([.,][0-9]+)*\s*" defaultValue={String(valor).replace('.', ',')} required={c.obrigatorio} autoComplete="off" />;
    return <input id={id} name={c.n} type={c.tipo ?? 'text'} defaultValue={valor} required={c.obrigatorio} autoComplete="off" />;
  };

  return (
    <>
      <h1 className="disp titulo-folha">{titulo}</h1>
      <form className="form" noValidate onSubmit={enviar}>
        {campos.map(c => {
          if (c.tipo === 'checkbox')
            return <label key={c.n} className="tog campo" data-largura="inteira"><input type="checkbox" name={c.n} defaultChecked={Boolean(v[c.n])} /> {c.rotulo}</label>;
          if (c.tipo === 'imagem') return <CampoImagem key={c.n} campo={c} inicial={v[c.n] ?? ''} ocupado={setOcupado} falha={falha} />;
          return (
            <div key={c.n} className="campo" data-largura={c.meia ? 'meia' : 'inteira'}>
              <label htmlFor={'f-' + c.n}>{c.rotulo}{c.obrigatorio ? ' *' : ''}</label>
              {controle(c)}
            </div>
          );
        })}
        <p className="erro" role="alert" ref={erroRef}>{erro}</p>
        <button className="btn largo" disabled={ocupado}>Salvar</button>
        {aoExcluir && <button type="button" className="btn perigo largo" onClick={excluir}>{confirmar ? 'Toque de novo para excluir' : 'Excluir'}</button>}
      </form>
    </>
  );
}
