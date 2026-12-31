import type { ReactNode } from 'react';

interface Props {
  name: string;
}

export function BotAvatar({ name }: Props) {
  const face = FACES[name];
  if (!face) return null;

  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
      {face}
    </svg>
  );
}

const FACES: Record<string, ReactNode> = {
  AceBot: (
    <>
      <circle cx="16" cy="16" r="16" fill="#3a3118" />
      <rect x="15" y="3" width="2" height="5" rx="1" fill="#f0d78c" />
      <circle cx="16" cy="3.2" r="1.6" fill="#7ee7ff" />
      <rect x="7" y="9" width="18" height="16" rx="4" fill="#e4c36a" />
      <rect x="9" y="14" width="14" height="5" rx="1.5" fill="#1a1408" />
      <circle cx="12.5" cy="16.5" r="1.3" fill="#7ee7ff" />
      <circle cx="19.5" cy="16.5" r="1.3" fill="#7ee7ff" />
      <rect x="12" y="21" width="8" height="1.4" rx="0.7" fill="#8a6a1a" />
    </>
  ),
  BluffKing: (
    <>
      <circle cx="16" cy="16" r="16" fill="#7f1d1d" />
      <path fill="#f0d78c" d="M8 11.5 10.2 6l2.3 3.2L16 4.5l3.5 4.7L21.8 6 24 11.5z" />
      <circle cx="16" cy="18" r="8" fill="#f0c2a0" />
      <path fill="#4a2c1a" d="M10 20.5c1.4 3.4 3.2 5 6 5s4.6-1.6 6-5c-1.8 1.4-3.8 2-6 2s-4.2-.6-6-2z" />
      <circle cx="13.2" cy="17" r="1.1" fill="#1a1408" />
      <circle cx="18.8" cy="17" r="1.1" fill="#1a1408" />
      <path d="M14.2 20.2c1 .8 2.6.8 3.6 0" fill="none" stroke="#7f1d1d" strokeWidth="1" strokeLinecap="round" />
    </>
  ),
  IceQueen: (
    <>
      <circle cx="16" cy="16" r="16" fill="#1e3a5f" />
      <path fill="#dbeafe" d="M7 16c0-7 3.4-11 9-11s9 4 9 11v2H7z" />
      <circle cx="16" cy="18.5" r="7.2" fill="#fde8ef" />
      <path fill="#93c5fd" d="M9 14.5c1.2-4 3.4-6.2 7-6.2s5.8 2.2 7 6.2c-2.2 1-4.4 1.4-7 1.4s-4.8-.4-7-1.4z" />
      <circle cx="13.3" cy="18" r="1" fill="#1e3a8a" />
      <circle cx="18.7" cy="18" r="1" fill="#1e3a8a" />
      <path d="M14.4 21.2h3.2" stroke="#9f1239" strokeWidth="0.9" strokeLinecap="round" />
      <path fill="#7dd3fc" d="M23 8.2 24.2 11l2.8 1.2-2.8 1.2L23 16.2 21.8 13.4 19 12.2l2.8-1.2z" />
    </>
  ),
  SharkAI: (
    <>
      <circle cx="16" cy="16" r="16" fill="#134e4a" />
      <path fill="#5eead4" d="M16 5.5 20 9.5h-8z" />
      <ellipse cx="16" cy="18" rx="9" ry="8" fill="#99f6e4" />
      <path fill="#115e59" d="M10 20.5c1.6 3 3.6 4.4 6 4.4s4.4-1.4 6-4.4H10z" />
      <path fill="#f8fafc" d="M11.5 20h2l-1 2zm3.2 0h2l-1 2zm3.3 0h2l-1 2z" />
      <circle cx="12.6" cy="15.5" r="1.15" fill="#042f2e" />
      <circle cx="19.4" cy="15.5" r="1.15" fill="#042f2e" />
    </>
  ),
  ProMax: (
    <>
      <circle cx="16" cy="16" r="16" fill="#9a3412" />
      <path fill="#1c1917" d="M8 15c.4-6 3-9 8-9s7.6 3 8 9c-2-2-4.6-3-8-3s-6 1-8 3z" />
      <circle cx="16" cy="19" r="7.4" fill="#f0c2a0" />
      <rect x="9.2" y="16.2" width="13.6" height="3.4" rx="1.4" fill="#111827" />
      <rect x="10.2" y="17" width="4.6" height="1.6" rx="0.6" fill="#67e8f9" />
      <rect x="17.2" y="17" width="4.6" height="1.6" rx="0.6" fill="#67e8f9" />
      <path d="M14 22.2c.7.7 3.3.7 4 0" fill="none" stroke="#9a3412" strokeWidth="0.9" strokeLinecap="round" />
    </>
  ),
  NitFox: (
    <>
      <circle cx="16" cy="16" r="16" fill="#14532d" />
      <path fill="#fb923c" d="M8 14 6 6.5 13 10zM24 14l2-7.5L19 10z" />
      <path fill="#fff7ed" d="M8.4 13.2 6.8 7.2 12.6 10.6zM23.6 13.2 25.2 7.2 19.4 10.6z" />
      <circle cx="16" cy="18.5" r="8" fill="#fdba74" />
      <ellipse cx="16" cy="21.5" rx="3.4" ry="2.6" fill="#fff7ed" />
      <circle cx="16" cy="20.6" r="1" fill="#1c1917" />
      <path d="M12.2 17.2h2.2M17.6 17.2h2.2" stroke="#1c1917" strokeWidth="1.1" strokeLinecap="round" />
    </>
  ),
  LagWolf: (
    <>
      <circle cx="16" cy="16" r="16" fill="#581c87" />
      <path fill="#d8b4fe" d="M7.5 15 5.2 6.2 13.2 11zM24.5 15l2.3-8.8L18.8 11z" />
      <circle cx="16" cy="18.5" r="8.2" fill="#e7e5e4" />
      <ellipse cx="16" cy="22" rx="3.2" ry="2.4" fill="#a8a29e" />
      <circle cx="16" cy="21.2" r="1.05" fill="#1c1917" />
      <circle cx="12.8" cy="17.2" r="1.15" fill="#facc15" />
      <circle cx="19.2" cy="17.2" r="1.15" fill="#facc15" />
      <circle cx="12.8" cy="17.2" r="0.45" fill="#1c1917" />
      <circle cx="19.2" cy="17.2" r="0.45" fill="#1c1917" />
    </>
  ),
  RiverRat: (
    <>
      <circle cx="16" cy="16" r="16" fill="#1e3a8a" />
      <circle cx="8.5" cy="11" r="3.2" fill="#d6d3d1" />
      <circle cx="23.5" cy="11" r="3.2" fill="#d6d3d1" />
      <circle cx="8.5" cy="11" r="1.6" fill="#fbcfe8" />
      <circle cx="23.5" cy="11" r="1.6" fill="#fbcfe8" />
      <circle cx="16" cy="18" r="8" fill="#e7e5e4" />
      <circle cx="16" cy="19.2" r="1.3" fill="#f9a8d4" />
      <circle cx="13" cy="16.8" r="1" fill="#1c1917" />
      <circle cx="19" cy="16.8" r="1" fill="#1c1917" />
      <path d="M10 18.2h3.2M18.8 18.2H22" stroke="#57534e" strokeWidth="0.7" strokeLinecap="round" />
      <rect x="14.2" y="21.4" width="1.4" height="2" rx="0.3" fill="#f8fafc" />
      <rect x="16.4" y="21.4" width="1.4" height="2" rx="0.3" fill="#f8fafc" />
    </>
  ),
};
