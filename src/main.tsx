import { createRoot } from 'react-dom/client';
import './estilos.css';
import { App } from './App';
import { avisar } from './componentes/ui';
import * as dados from './lib/dados';
import * as backup from './lib/backup';
import { sincronizar } from './lib/sincronizar';
import { pendentes, verificarAvisos } from './lib/avisos';
import { iniciarAtualizacoes } from './lib/atualizacao';
import { iniciarNuvem } from './lib/nuvem';
import { iniciarSons } from './lib/sons';

iniciarSons();

const raiz = createRoot(document.getElementById('root')!);

if (import.meta.env.PROD) iniciarAtualizacoes().catch(f => console.error('Sem modo offline:', f));

/* Só no build de teste: dá acesso aos dados para os testes automáticos */
if (import.meta.env.MODE === 'teste') (window as any).__pw = { ...dados, ...backup, sincronizar, pendentes };

async function conferirAvisos() {
  if (dados.config('avisos')?.ativo && Notification.permission === 'granted' && 'serviceWorker' in navigator)
    await verificarAvisos(await navigator.serviceWorker.ready);
}

try {
  await dados.carregar();
  raiz.render(<App />);
  navigator.storage?.persist?.();
  iniciarNuvem().catch(console.error);
  sincronizar()
    .then(r => { if (r && r.novos + r.atualizados) avisar(`Dados carregados: ${r.novos} novos, ${r.atualizados} atualizados`); })
    .catch(f => { console.error(f); avisar('Não consegui carregar os dados automáticos'); })
    .finally(() => conferirAvisos().catch(console.error));
  setInterval(() => conferirAvisos().catch(console.error), 60000);
} catch (f) {
  console.error(f);
  raiz.render(<p className="empty">Não consegui abrir o armazenamento do aparelho. Feche o app e abra de novo. Se estiver em aba anônima, use uma aba normal.</p>);
}
