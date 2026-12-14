/* Menu: atualizar os dados automáticos e guardar uma cópia. Não importa nem altera nada. */
import { useEffect, useRef, useState } from 'react';
import { config } from '../lib/dados';
import { montarBackup, restaurarBackup } from '../lib/backup';
import { sincronizar } from '../lib/sincronizar';
import { conciliar, destinoDaNuvem, nuvemConfigurada, useNuvem } from '../lib/nuvem';
import { GITHUB, guardarToken, lerToken } from '../lib/github';
import { verificarAgora } from '../lib/atualizacao';
import { mensagem, paraCampo } from '../lib/util';
import { avisar, fecharFolha, useDados } from '../componentes/ui';
import { Musica } from '../componentes/Musica';
import { Sons } from '../componentes/Sons';

const CHAVE_COPIA = 'ld.copiaEm';
const guardouAgora = () => localStorage.setItem(CHAVE_COPIA, new Date().toISOString());

/* No Android abre a folha de compartilhar (Drive, WhatsApp, e-mail…), o jeito mais fácil de guardar o arquivo fora do app */
async function exportar() {
  const nome = `legends-database-backup-${paraCampo(new Date(), false)}.json`;
  const conteudo = JSON.stringify(montarBackup());
  const arquivo = new File([conteudo], nome, { type: 'application/json' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: 'Backup do Legends Database' }); guardouAgora(); avisar('Cópia enviada'); return; }
    catch (f) { if ((f as Error).name === 'AbortError') return; /* outro erro: baixa o arquivo */ }
  }
  const url = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  guardouAgora();
  avisar('Cópia baixada');
}

async function restaurar(arquivo: File) {
  try {
    const r = await restaurarBackup(await arquivo.text());
    avisar(r.acrescentados > 0 ? `Restaurado: ${r.acrescentados} itens voltaram` : 'Tudo o que estava no arquivo já está no app');
  } catch (f) { avisar(mensagem(f)); }
}

async function atualizar() {
  try {
    const r = await sincronizar({ forcar: true });
    fecharFolha();
    avisar(!r ? 'Não consegui buscar os dados agora' : r.novos + r.atualizados ? `${r.novos} novos, ${r.atualizados} atualizados` : 'Já está em dia');
  } catch (f) { avisar(mensagem(f)); }
}

async function salvarNaNuvem() {
  try {
    const r = await conciliar();
    avisar(r === 'restaurado' ? 'Marcas restauradas da nuvem' : r === 'unido' ? 'Marcas unidas com as da nuvem' : r === 'enviado' ? 'Marcas salvas na nuvem' : r === 'ocupado' ? 'Já estou sincronizando' : 'Nuvem já está igual');
  } catch (f) { avisar(mensagem(f)); }
}

/* O token fica só neste aparelho. Ao colar, já confere com o GitHub e sobe/desce as marcas. */
async function salvarToken(valor: string, depois: (tem: boolean) => void) {
  guardarToken(valor);
  depois(Boolean(lerToken()));
  if (valor.trim()) await salvarNaNuvem(); else avisar('Token removido deste aparelho');
}

async function conferirApp() {
  avisar('Procurando versão nova…');
  const r = await verificarAgora();
  if (r === 'nova') fecharFolha(); // o aviso com o botão Atualizar aparece no topo da tela
  else avisar(r === 'atual' ? 'O app já está na versão mais nova' : 'Não consegui verificar agora. Confira a conexão.');
}

export function Menu() {
  const banco = useDados();
  const sync = config('sync', banco);
  const erroNuvem = useNuvem();
  const entrada = useRef<HTMLInputElement>(null);
  const [temToken, setTemToken] = useState(Boolean(lerToken()));
  const campoToken = useRef<HTMLInputElement>(null);
  const copiaEm = localStorage.getItem(CHAVE_COPIA);
  const copia = config('nuvem', banco)?.visto;
  const [protegido, setProtegido] = useState<boolean>();
  useEffect(() => { navigator.storage?.persisted?.().then(setProtegido); }, []);

  return (
    <>
      <h1 className="disp titulo-folha">Menu</h1>
      <Musica />
      <Sons />
      <button className="btn largo" onClick={atualizar}>Atualizar dados</button>
      <p className="mut">
        {sync ? `Dados coletados em ${new Date(sync.gerado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Nenhum dado automático carregado.'}<br />
        Eventos e notícias: site oficial. Carros: Asphalt Wiki (dados de fãs, CC BY-SA).
      </p>
      <button className="btn sec largo" onClick={conferirApp}>Procurar atualização do app</button>
      <p className="mut">O app também procura sozinho ao abrir e a cada 30 minutos. Quando achar, avisa no topo da tela.</p>
      <h2 className="disp">Cópia das suas marcas</h2>
      <p className="mut">
        Interesses, carros que você tem e o histórico ficam só neste aparelho: <b>se você apagar o app, eles se perdem</b>.
        Guarde uma cópia (no Drive, no WhatsApp, onde preferir) e restaure no app novo.
        {copiaEm ? ` Última cópia: ${new Date(copiaEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : ' Você ainda não guardou nenhuma cópia.'}
      </p>
      <button className="btn sec largo" data-acao="guardarCopia" onClick={exportar}>Guardar cópia (backup)</button>
      <button className="btn sec largo" data-acao="restaurarCopia" onClick={() => entrada.current?.click()}>Restaurar cópia</button>
      <input ref={entrada} type="file" accept="application/json,.json" hidden aria-label="Arquivo de backup"
        onChange={e => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) restaurar(f); }} />
      <p className="mut">Restaurar junta o arquivo com o que já está no app: nada é trocado nem apagado.</p>
      <h2 className="disp">Nuvem</h2>
      {nuvemConfigurada ? <>
        <button className="btn sec largo" data-acao="nuvem" onClick={salvarNaNuvem}>Sincronizar com a nuvem agora</button>
        <p className="mut" role="status">
          Suas marcas (interesses e configurações) sobem sozinhas e voltam se você apagar e instalar o app de novo.
          {copia ? ` Última cópia: ${new Date(copia).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : ' Ainda não há cópia na nuvem.'}
          {erroNuvem && <><br /><b>Atenção:</b> {erroNuvem}</>}
        </p>
        {destinoDaNuvem === 'github' && <>
          <p className="mut">
            Salvo no repositório público <b>{GITHUB.dono}/{GITHUB.repositorio}</b>, ramo {GITHUB.ramo} (arquivo {GITHUB.arquivo}); cada mudança vira um commit lá.
            Para o app gravar, cole abaixo um token do GitHub (Contents: leitura e escrita).
            Ele fica apenas neste aparelho. Para restaurar num app novo, o token não é preciso: só para salvar de novo.
          </p>
          <div className="campo">
            <input ref={campoToken} type="password" placeholder={temToken ? 'Token guardado neste aparelho' : 'Cole o token do GitHub'}
              aria-label="Token do GitHub" autoComplete="off" autoCapitalize="off" spellCheck={false} />
          </div>
          <button className="btn sec largo" data-acao="salvarToken" onClick={() => {
            const v = campoToken.current?.value ?? '';
            if (campoToken.current) campoToken.current.value = '';
            if (v.trim()) salvarToken(v, setTemToken);
          }}>Guardar token e sincronizar</button>
          {temToken && <button className="btn sec largo" data-acao="removerToken" onClick={() => salvarToken('', setTemToken)}>Remover token deste aparelho</button>}
        </>}
      </> : <p className="mut">Backup automático na nuvem: desligado (opcional; veja o LEIAME).</p>}
      {protegido !== undefined &&
        <p className="mut">{protegido ? 'Armazenamento protegido contra limpeza automática.' : 'O navegador ainda pode apagar os dados se faltar espaço. Instalar o app reduz esse risco.'}</p>}
    </>
  );
}
