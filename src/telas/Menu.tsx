/* Menu: atualizar os dados automáticos e guardar uma cópia. Não importa nem altera nada. */
import { useEffect, useState } from 'react';
import { config } from '../lib/dados';
import { montarBackup } from '../lib/backup';
import { sincronizar } from '../lib/sincronizar';
import { verificarAgora } from '../lib/atualizacao';
import { mensagem, paraCampo } from '../lib/util';
import { avisar, fecharFolha, useDados } from '../componentes/ui';
import { Musica } from '../componentes/Musica';

function exportar() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(montarBackup())], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `legends-database-backup-${paraCampo(new Date(), false)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  avisar('Cópia baixada');
}

async function atualizar() {
  try {
    const r = await sincronizar({ forcar: true });
    fecharFolha();
    avisar(!r ? 'Não consegui buscar os dados agora' : r.novos + r.atualizados ? `${r.novos} novos, ${r.atualizados} atualizados` : 'Já está em dia');
  } catch (f) { avisar(mensagem(f)); }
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
  const [protegido, setProtegido] = useState<boolean>();
  useEffect(() => { navigator.storage?.persisted?.().then(setProtegido); }, []);

  return (
    <>
      <h1 className="disp titulo-folha">Menu</h1>
      <Musica />
      <button className="btn largo" onClick={atualizar}>Atualizar dados</button>
      <p className="mut">
        {sync ? `Dados coletados em ${new Date(sync.gerado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Nenhum dado automático carregado.'}<br />
        Eventos e notícias: site oficial. Carros: Asphalt Wiki (dados de fãs, CC BY-SA).
      </p>
      <button className="btn sec largo" onClick={conferirApp}>Procurar atualização do app</button>
      <p className="mut">O app também procura sozinho ao abrir e a cada 30 minutos. Quando achar, avisa no topo da tela.</p>
      <button className="btn sec largo" onClick={exportar}>Guardar cópia (backup)</button>
      <p className="mut">Os dados vêm só do site oficial e da wiki. Seus interesses ficam neste aparelho: guarde uma cópia de vez em quando.</p>
      {protegido !== undefined &&
        <p className="mut">{protegido ? 'Armazenamento protegido contra limpeza automática.' : 'O navegador ainda pode apagar os dados se faltar espaço. Instalar o app reduz esse risco.'}</p>}
    </>
  );
}
