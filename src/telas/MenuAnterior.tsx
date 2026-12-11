/* Versão anterior do Menu (backup, temporada, atualização e notificações).
   Não está ligada a nada: foi tirada do menu para ficar só a atualização.
   Pode ser reaproveitada em outra tela ou apagada. */
import { useEffect, useState } from 'react';
import { config, pegar, salvar, substituirTudo } from '../lib/dados';
import { contagem, lerBackup, montarBackup } from '../lib/backup';
import { sincronizar } from '../lib/sincronizar';
import { verificarAvisos } from '../lib/avisos';
import { mensagem, paraCampo } from '../lib/util';
import type { Banco } from '../lib/tipos';
import { avisar, fecharFolha, useDados } from '../componentes/ui';
import { editarTemporada } from './Eventos';

function exportar() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(montarBackup())], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `legends-database-backup-${paraCampo(new Date(), false)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  avisar('Backup baixado');
}

async function atualizar() {
  try {
    const r = await sincronizar({ forcar: true });
    fecharFolha();
    avisar(!r ? 'Não consegui buscar os dados agora' : r.novos + r.atualizados ? `${r.novos} novos, ${r.atualizados} atualizados` : 'Já está em dia');
  } catch (f) { avisar(mensagem(f)); }
}

function Notificacoes() {
  const opcoes = config('avisos', useDados());
  const ativo = Boolean(opcoes?.ativo) && typeof Notification !== 'undefined' && Notification.permission === 'granted';
  const [erro, setErro] = useState('');

  async function alternar() {
    setErro('');
    const atual = { id: 'avisos', enviados: opcoes?.enviados ?? [] };
    try {
      if (ativo) { await salvar('config', { ...atual, ativo: false }); return; }
      if (typeof Notification === 'undefined' || !('serviceWorker' in navigator)) return setErro('Este navegador não tem notificações.');
      if (await Notification.requestPermission() !== 'granted') return setErro('A permissão foi negada. Libere nas configurações do site no Chrome.');
      await salvar('config', { ...atual, ativo: true });
      const registro = await navigator.serviceWorker.ready;
      try { await (registro as any).periodicSync?.register('avisos', { minInterval: 12 * 36e5 }); }
      catch { /* o Android só concede a apps instalados */ }
      await verificarAvisos(registro);
    } catch (f) { setErro(mensagem(f)); }
  }

  return (
    <>
      <button className="btn sec largo" data-acao="avisos" aria-pressed={ativo} onClick={alternar}>{ativo ? 'Desativar notificações' : 'Ativar notificações'}</button>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <p className="mut">Avisa lembretes e eventos que acabam em 24 h. Com o app aberto é na hora; fechado, depende de o Android acordá-lo.</p>
    </>
  );
}

export function MenuAnterior() {
  const banco = useDados();
  const sync = config('sync', banco);
  const [importacao, setImportacao] = useState<{ erro: string } | { novo: Banco; ignorados: number } | null>(null);
  const [protegido, setProtegido] = useState<boolean>();
  useEffect(() => { navigator.storage?.persisted?.().then(setProtegido); }, []);

  async function importar(entrada: HTMLInputElement) {
    const arquivo = entrada.files?.[0];
    if (!arquivo) return;
    try { setImportacao(lerBackup(await arquivo.text())); }
    catch (f) { setImportacao({ erro: mensagem(f) }); }
    entrada.value = '';
  }

  async function restaurar(novo: Banco) {
    try { await substituirTudo(novo); fecharFolha(); avisar('Backup restaurado'); }
    catch (f) { setImportacao({ erro: mensagem(f) }); }
  }

  return (
    <>
      <h1 className="disp titulo-folha">Menu</h1>
      <button className="btn largo" onClick={exportar}>Exportar backup</button>
      <label className="btn sec largo">Importar backup<input type="file" accept=".json,application/json" hidden onChange={e => importar(e.currentTarget)} /></label>
      {importacao && ('erro' in importacao
        ? <p className="erro" role="alert">{importacao.erro}</p>
        : <div className="card alerta">
            <p><strong>No arquivo:</strong> {contagem(importacao.novo)}.{importacao.ignorados ? ` ${importacao.ignorados} registro(s) inválido(s) serão ignorados.` : ''}</p>
            <p>Isso <strong>substitui tudo</strong> o que está no aparelho ({contagem(pegar())}), inclusive notas e temporada.</p>
            <button className="btn perigo largo" onClick={() => restaurar(importacao.novo)}>Substituir tudo</button>
          </div>)}
      <button className="btn sec largo" data-acao="temporada" onClick={editarTemporada}>Temporada</button>
      <button className="btn sec largo" onClick={atualizar}>Atualizar dados</button>
      <Notificacoes />
      <p className="mut">
        {sync ? `Dados coletados em ${new Date(sync.gerado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Nenhum dado automático carregado.'}<br />
        Eventos e notícias: site oficial. Carros: Asphalt Wiki (dados de fãs, CC BY-SA).
      </p>
      <p className="mut">Seus dados ficam só neste aparelho. Exporte um backup de vez em quando.</p>
      {protegido !== undefined &&
        <p className="mut">{protegido ? 'Armazenamento protegido contra limpeza automática.' : 'O navegador ainda pode apagar os dados se faltar espaço. Instalar o app reduz esse risco.'}</p>}
    </>
  );
}
