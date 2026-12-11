/* Menu: só atualiza os dados automáticos (eventos, notícias e carros) */
import { config } from '../lib/dados';
import { sincronizar } from '../lib/sincronizar';
import { mensagem } from '../lib/util';
import { avisar, fecharFolha, useDados } from '../componentes/ui';

async function atualizar() {
  try {
    const r = await sincronizar({ forcar: true });
    fecharFolha();
    avisar(!r ? 'Não consegui buscar os dados agora' : r.novos + r.atualizados ? `${r.novos} novos, ${r.atualizados} atualizados` : 'Já está em dia');
  } catch (f) { avisar(mensagem(f)); }
}

export function Menu() {
  const sync = config('sync', useDados());
  return (
    <>
      <h1 className="disp titulo-folha">Atualizar dados</h1>
      <button className="btn largo" onClick={atualizar}>Atualizar agora</button>
      <p className="mut">
        {sync ? `Dados coletados em ${new Date(sync.gerado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.` : 'Nenhum dado automático carregado.'}<br />
        Eventos e notícias: site oficial. Carros: Asphalt Wiki (dados de fãs, CC BY-SA).
      </p>
    </>
  );
}
