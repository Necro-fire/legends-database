/* Tela Planner: metas, lembretes e notas */
import { useEffect, useRef, type FormEvent } from 'react';
import { config, pegar, remover, salvar } from '../lib/dados';
import { TIPOS_META } from '../lib/modelos';
import { data, diasEntre, fmt, hora, mensagem } from '../lib/util';
import type { Lembrete } from '../lib/tipos';
import { abrirFolha, avisar, useAgora, useDados } from '../componentes/ui';
import { Barra, IconeLapis, SeloTipo, Vazio } from '../componentes/Pecas';
import { Formulario } from '../componentes/Formulario';

const falhou = (f: unknown) => avisar(mensagem(f));

const quandoTexto = (l: Lembrete) => {
  if (!l.quando) return 'Sem data';
  const d = data(l.quando), n = diasEntre(new Date(), d);
  const dia = n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n === -1 ? 'Ontem' : fmt(d, { day: 'numeric', month: 'short' });
  const texto = l.quando.length > 10 ? `${dia}, ${hora(d)}` : dia;
  return !l.feito && d < new Date() ? `${texto} · atrasado` : texto;
};

function editarMeta(id?: string) {
  const m = pegar().metas.find(x => x.id === id);
  abrirFolha(<Formulario
    titulo={m ? 'Editar meta' : 'Nova meta'}
    valores={m ?? { atual: 0, total: 10, tipo: 'outro' }}
    campos={[
      { n: 'titulo', rotulo: 'Título', obrigatorio: true },
      { n: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: Object.entries(TIPOS_META).map(([k, v]) => [k, v[0]]) },
      { n: 'atual', rotulo: 'Já fiz', tipo: 'number', meia: true },
      { n: 'total', rotulo: 'Objetivo', tipo: 'number', obrigatorio: true, meia: true },
    ]}
    aoSalvar={v => salvar('metas', { ...m, ...v })}
    aoExcluir={m && (() => remover('metas', m.id))}
  />, { travada: true });
}

function editarLembrete(l: Lembrete) {
  abrirFolha(<Formulario
    titulo="Editar lembrete"
    valores={l}
    campos={[
      { n: 'texto', rotulo: 'Lembrete', obrigatorio: true },
      { n: 'quando', rotulo: 'Quando', tipo: 'datetime-local' },
    ]}
    aoSalvar={v => salvar('lembretes', { ...l, ...v })}
    aoExcluir={() => remover('lembretes', l.id)}
  />, { travada: true });
}

async function adicionar(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  const form = e.currentTarget;
  const campo = (n: string) => (form.elements.namedItem(n) as HTMLInputElement).value;
  const texto = campo('texto').trim();
  if (!texto) return;
  try {
    await salvar('lembretes', { texto, quando: campo('quando') });
    form.reset();
  } catch (f) { falhou(f); }
}

function CampoNotas({ texto }: { texto: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  /* Não sobrescreve o que está sendo digitado */
  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current) ref.current.value = texto;
  }, [texto]);
  /* Grava a cada tecla: o Android pode fechar o app a qualquer momento */
  return <textarea id="notes" aria-label="Notas" ref={ref} defaultValue={texto} onInput={e => salvar('config', { id: 'notas', texto: e.currentTarget.value }).catch(falhou)} />;
}

export function Planner() {
  const banco = useDados();
  useAgora(60000);
  const { metas } = banco;
  const ordem = (l: Lembrete) => l.quando ? data(l.quando).getTime() : Number.MAX_SAFE_INTEGER;
  const lembretes = [...banco.lembretes].sort((a, b) => Number(a.feito) - Number(b.feito) || ordem(a) - ordem(b));

  return (
    <>
      <h1 className="disp ptitle">Planner</h1><p className="psub">Metas, lembretes e notas</p>
      <h2 className="disp mt-3.5">Metas<span className="ln" /><small id="gSum">{metas.length ? `${metas.filter(m => m.atual < m.total).length} em andamento` : ''}</small></h2>
      <div className="list" id="goals">
        {metas.map(m => (
          <div key={m.id} className="card goal">
            <div className="topo"><SeloTipo tipo={m.tipo} /><button className="ib pq" aria-label="Editar meta" onClick={() => editarMeta(m.id)}><IconeLapis /></button></div>
            <h4>{m.titulo}</h4>
            <Barra fracao={m.atual / m.total} cor={TIPOS_META[m.tipo][1]} />
            <div className="row"><span>{m.atual} de {m.total}</span><span>{Math.floor(m.atual / m.total * 100)}%</span></div>
            <div className="passos">
              {[-1, 1].map(passo => (
                <button key={passo} className="btn sec" data-acao="passoMeta" data-v={passo} aria-label={passo < 0 ? 'Diminuir um' : 'Somar um'}
                  onClick={() => salvar('metas', { ...m, atual: m.atual + passo }).catch(falhou)}>{passo < 0 ? '−1' : '+1'}</button>
              ))}
            </div>
          </div>
        ))}
        {metas.length === 0 && <Vazio texto="Nenhuma meta ainda." />}
      </div>
      <button className="btn largo" data-acao="novaMeta" onClick={() => editarMeta()}>+ Meta</button>

      <h2 className="disp">Lembretes<span className="ln" /></h2>
      <div className="card py-1" id="rems">
        {lembretes.map(l => (
          <div key={l.id} className={`rem ${l.feito ? 'done' : ''}`}>
            <input type="checkbox" id={'r-' + l.id} checked={l.feito} onChange={e => salvar('lembretes', { ...l, feito: e.target.checked }).catch(falhou)} />
            <label htmlFor={'r-' + l.id}>{l.texto}<small>{quandoTexto(l)}</small></label>
            <button className="ib pq" aria-label="Editar lembrete" onClick={() => editarLembrete(l)}><IconeLapis /></button>
          </div>
        ))}
        {lembretes.length === 0 && <p className="empty">Sem lembretes.</p>}
      </div>
      <form className="add" id="addF" onSubmit={adicionar}>
        <input id="remT" name="texto" placeholder="Novo lembrete" aria-label="Novo lembrete" autoComplete="off" required />
        <input id="remW" name="quando" type="datetime-local" aria-label="Quando" />
        <button className="btn">Adicionar</button>
      </form>

      <h2 className="disp">Notas<span className="ln" /></h2>
      <CampoNotas texto={config('notas', banco)?.texto ?? ''} />
    </>
  );
}
