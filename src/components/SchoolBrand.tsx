import React from 'react';
import { useSettings } from '../lib/useSettings';
import { cn } from '../lib/utils';

/** Logo + nombre en la parte superior del app. Usa la marca de la escuelita cuando está configurada. */
export function SchoolBrand({ size = 'md', onClick }: { size?: 'sm' | 'md'; onClick?: () => void }) {
  const settings = useSettings();
  const name = (settings.schoolName || '').trim();
  const logo = settings.schoolLogo || '';
  const box = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 lg:w-10 lg:h-10 rounded-xl';

  const content = (
    <>
      <div className={cn(box, 'overflow-hidden flex items-center justify-center shrink-0', logo ? 'bg-white/5' : 'shadow-emerald-500/10 shadow-lg')}>
        <img
          src={logo || 'img/logo-futbol-pro.png'}
          alt={name || 'FútbolPro'}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain"
        />
      </div>
      {name ? (
        <div className="min-w-0 text-left">
          <div className={cn('font-display font-black text-white leading-tight truncate', size === 'sm' ? 'text-sm max-w-[200px]' : 'text-base lg:text-lg max-w-[170px]')}>
            {name}
          </div>
          <div className="text-[10px] font-medium text-zinc-500 leading-none mt-0.5">
            con Fútbol<span className="text-emerald-500">Pro</span>
          </div>
        </div>
      ) : (
        <span className={cn('font-display text-white leading-none', size === 'sm' ? 'font-bold' : 'font-black text-lg lg:text-xl')}>
          Fútbol<span className="text-emerald-500">Pro</span>
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button onClick={onClick} className="flex items-center gap-2.5 text-left focus:outline-none min-w-0">
        {content}
      </button>
    );
  }
  return <div className="flex items-center gap-3 min-w-0">{content}</div>;
}
