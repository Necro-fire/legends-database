/* Vídeo de abertura (public/abertura/abertura.mp4): toca uma vez ao abrir o app, com botão Pular.
   O vídeo sempre toca com som: se o navegador bloquear o som automático, a abertura espera um toque do dono
   ("Toque para começar") e só então toca. Se o arquivo não abrir
   (por exemplo, sem internet, já que ele fica fora do cache do app), a abertura é ignorada. */
import { useEffect, useRef, useState } from 'react';

let jaTocou = false; // vale até o app ser fechado

export function Abertura({ onFim }: { onFim: () => void }) {
  const [estado, setEstado] = useState<'tocando' | 'espera' | 'saindo' | 'fim'>(jaTocou ? 'fim' : 'tocando');
  const video = useRef<HTMLVideoElement>(null);
  const terminou = useRef(false);

  const terminar = () => {
    if (terminou.current) return;
    terminou.current = true;
    jaTocou = true;
    setEstado('saindo');
    setTimeout(() => setEstado('fim'), 400);
    onFim(); // a música de fundo só começa depois da abertura
  };

  useEffect(() => {
    if (jaTocou) { terminou.current = true; onFim(); return; }
    const v = video.current;
    if (!v) return;
    v.play().catch(f => { if (f?.name === 'NotAllowedError') setEstado('espera'); else terminar(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* O toque do dono libera o som: só então o vídeo começa */
  const comecar = () => {
    setEstado('tocando');
    video.current?.play().catch(terminar);
  };

  if (estado === 'fim') return null;
  return (
    <div className={`abertura ${estado === 'saindo' ? 'fim' : ''}`} role="presentation">
      <video ref={video} src="./abertura/abertura.mp4" playsInline preload="auto" onEnded={terminar} onError={terminar} />
      {estado === 'espera' && <button className="cta comecar disp" data-acao="comecarAbertura" onClick={comecar}>Toque para começar</button>}
      <button className="btn sec pular" data-acao="pularAbertura" onClick={terminar}>Pular</button>
    </div>
  );
}
