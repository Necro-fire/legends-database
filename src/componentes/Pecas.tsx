/* Pedaços de interface usados por mais de uma tela */
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { TIPOS_META } from '../lib/modelos';
import type { TipoMeta } from '../lib/tipos';

const claras = ['#ffd21f', '#2ee6a6', '#29c6ff', '#9aa6c8', '#ff8a3d', '#9d8cff'];

export const Selo = ({ texto, cor }: { texto: string; cor: string }) =>
  <span className="badge" style={{ background: cor, color: claras.includes(cor) ? '#120d2e' : '#fff' }}><span>{texto}</span></span>;
export const SeloTipo = ({ tipo }: { tipo: TipoMeta }) => <Selo texto={TIPOS_META[tipo][0]} cor={TIPOS_META[tipo][1]} />;

export const Barra = ({ fracao, cor }: { fracao: number; cor: string }) =>
  <div className="mini"><i style={{ width: `${Math.round(Math.min(1, Math.max(0, fracao)) * 100)}%`, background: cor }} /></div>;

export const Vazio = ({ texto, children }: { texto: string; children?: ReactNode }) =>
  <div className="empty"><p>{texto}</p>{children}</div>;

/* Linha "rótulo ... valor" das fichas */
export const Info = ({ rotulo, children }: { rotulo: string; children: ReactNode }) =>
  <div className="row mt-1 text-[15px]"><span>{rotulo}</span><strong className="text-right text-white">{children}</strong></div>;

/* Tabela das fichas: a primeira coluna é o cabeçalho da linha */
export const Tabela = ({ colunas, linhas }: { colunas: string[]; linhas: ReactNode[][] }) =>
  <table className="tab">
    <thead><tr>{colunas.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
    <tbody>{linhas.map((l, i) => <tr key={i}>{l.map((v, j) => j ? <td key={j}>{v}</td> : <th key={j} scope="row">{v}</th>)}</tr>)}</tbody>
  </table>;

/* Propriedades de um cartão que abre ao toque ou pelo teclado */
export const tocavel = (abrir: () => void) => ({
  role: 'button', tabIndex: 0, onClick: abrir,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrir(); }
  },
});

/* Imagens padrão, recortadas da referência escolhida pelo dono. [arquivo, enquadramento] */
const CAPAS = {
  paris: ['paris.jpg', '85% 70%'],
  cidade: ['cidade.jpg', '75% 50%'],
  corrida: ['corrida.jpg', '40% 50%'],
  classeS: ['classe-s.jpg', '62% 50%'],
  comunidade: ['paris.jpg', '35% 70%'],
  guias: ['guias.jpg', '50% 50%'],
} as const;
export type NomeCapa = keyof typeof CAPAS;

export const CapaPadrao = ({ nome, classe = 'capa' }: { nome: NomeCapa; classe?: string }) =>
  <img className={classe} src={`imagens/${CAPAS[nome][0]}`} style={{ objectPosition: CAPAS[nome][1] }} alt="" />;

/* Mostra a imagem; se não houver ou não carregar (sem internet, por exemplo), entra a reserva */
export function Imagem({ src, classe, reserva = null }: { src: string; classe: string; reserva?: ReactNode }) {
  const [falhou, setFalhou] = useState('');
  if (!src || falhou === src) return <>{reserva}</>;
  /* crossOrigin precisa vir antes do src; sem ele o cache offline ocupa muito mais espaço */
  return <img className={classe} crossOrigin={src.startsWith('data:') ? undefined : 'anonymous'} loading="lazy" decoding="async"
    src={src} alt="" onError={() => setFalhou(src)} />;
}

export const Capa = ({ src, nome }: { src: string; nome: NomeCapa }) =>
  <Imagem src={src} classe="capa" reserva={<CapaPadrao nome={nome} />} />;

/* Desenho de garagem para carros sem foto */
export function Garagem({ cor, semente }: { cor: string; semente: number }) {
  let s = semente + 3;
  const sorteio = () => (s = s * 16807 % 2147483647) / 2147483647;
  return (
    <svg viewBox="0 0 160 96" preserveAspectRatio="xMidYMid slice">
      <rect width="160" height="96" fill="#140e34" />
      <path d="M0 62h160v34H0z" fill="#0b0820" />
      <ellipse cx="80" cy="70" rx="70" ry="10" fill={cor} opacity=".22" />
      {[0, 1, 2].map(i => <path key={i} d={`M${(30 + i * 45 + sorteio() * 10).toFixed(1)} 0l-14 62`} stroke={cor} strokeOpacity=".18" strokeWidth="10" />)}
      <path d="M0 62h160" stroke={cor} strokeOpacity=".6" />
      <use href="#side" x="18" y="30" width="124" height="46" style={{ color: cor }} />
    </svg>
  );
}

export const DefinicoesSvg = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <defs>
      <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".45" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <symbol id="side" viewBox="0 0 120 44"><ellipse cx="60" cy="41" rx="56" ry="3" fill="#000" opacity=".5" /><path d="M4 33c0-6 4-8 12-9l22-4c8-7 18-10 32-10 12 0 20 4 28 10l12 2c5 1 6 5 6 10l-4 2H4z" fill="currentColor" /><path d="M4 33c0-6 4-8 12-9l22-4c8-7 18-10 32-10 12 0 20 4 28 10l12 2" fill="url(#shine)" /><path d="M44 20c8-6 16-8 26-8 8 0 14 3 20 8z" fill="#0b0820" opacity=".8" /><path d="M108 24h6v3h-6z" fill="#ff2d55" /><circle cx="28" cy="34" r="8" fill="#050508" /><circle cx="28" cy="34" r="4" fill="#6b6590" /><circle cx="94" cy="34" r="8" fill="#050508" /><circle cx="94" cy="34" r="4" fill="#6b6590" /></symbol>
    </defs>
  </svg>
);

export const IconeRelogio = () => <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
export const IconeMarcador = ({ cheio }: { cheio: boolean }) =>
  <svg width="20" height="20" viewBox="0 0 24 24" fill={cheio ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M6 3h12v18l-6-4-6 4z" /></svg>;
export const IconeLapis = () =>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" /></svg>;
