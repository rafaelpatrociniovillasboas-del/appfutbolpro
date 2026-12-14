import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { renderPlayerCard, downloadPlayerCard } from '../lib/playerCard';

// Cartita del jugador (estilo carta de colección) generada a partir de sus evaluaciones
export default function PlayerCard({ athlete, className = '', showDownload = false, onClick }: {
  athlete: any; className?: string; showDownload?: boolean; onClick?: () => void; key?: React.Key;
}) {
  const [src, setSrc] = useState('');
  const sig = JSON.stringify([athlete?.name, athlete?.photo?.length, athlete?.photo?.slice(-40), athlete?.position, athlete?.category, athlete?.ratings]);

  useEffect(() => {
    let alive = true;
    renderPlayerCard(athlete, 1).then((u) => { if (alive) setSrc(u); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  return (
    <div className={className}>
      <button type="button" onClick={onClick} disabled={!onClick} className="block w-full focus:outline-none disabled:cursor-default">
        {src ? (
          <img src={src} alt={`Cartita de ${athlete?.name || 'jugador'}`} className="w-full h-auto drop-shadow-[0_10px_25px_rgba(0,0,0,0.5)]" />
        ) : (
          <div className="w-full aspect-[5/7] rounded-3xl bg-zinc-900 animate-pulse" />
        )}
      </button>
      {showDownload && (
        <button
          type="button"
          onClick={() => downloadPlayerCard(athlete)}
          className="mt-4 w-full flex items-center justify-center gap-2 bg-emerald-500 text-black py-3 rounded-xl font-bold text-sm hover:bg-emerald-400 transition-colors focus:outline-none"
        >
          <Download className="w-4 h-4" /> Descargar cartita
        </button>
      )}
    </div>
  );
}
