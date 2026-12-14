import React, { useState, useMemo, useEffect } from 'react';
import { Search, ArrowLeft, Star, Play, X, Users, BarChart3, Filter } from 'lucide-react';
import { TRAINING_VIDEOS, AGE_CATEGORIES, LEVELS, FOCUSES, TrainingVideo, Level } from '../data/trainingVideos';
import { THUMB_ATLAS, ATLAS_COLS, ATLAS_ROWS } from '../data/thumbAtlas';

// Build de vista previa (Artifact): miniaturas agrupadas en atlas y video abierto fuera de la página
const PREVIEW_BUILD = import.meta.env.VITE_PREVIEW_BUILD === '1';
function ThumbImage({ id }: { id: string }) {
  const pos = PREVIEW_BUILD ? THUMB_ATLAS[id] : undefined;
  if (!pos) {
    return (
      <img src={`thumbs/${id}.webp`} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
    );
  }
  const [atlas, i] = pos;
  const col = i % ATLAS_COLS, row = Math.floor(i / ATLAS_COLS);
  return (
    <div className="absolute inset-0 flex items-center" aria-hidden="true">
      <div
        className="w-full aspect-[9/16] group-hover:scale-105 transition-transform duration-500"
        style={{
          backgroundImage: `url(thumbs-atlas/a${atlas}.webp)`,
          backgroundSize: `${ATLAS_COLS * 100}% ${ATLAS_ROWS * 100}%`,
          backgroundPosition: `${(col * 100) / (ATLAS_COLS - 1)}% ${(row * 100) / (ATLAS_ROWS - 1)}%`,
        }}
      />
    </div>
  );
}

type DrillLibraryProps = {
  onBack: () => void;
};

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const previewUrl = (id: string) => `https://drive.google.com/file/d/${id}/preview`;

// Reproductor del propio app.
// El video viene de Google Drive, pasando por futbolpro.com.br/video/ID (Cloudflare) o /video/ID (netlify.toml):
// así el navegador no choca con los bloqueos de cookies/terceros de Google.
// Mientras carga, muestra la miniatura (nunca pantalla negra). Si el navegador bloquea el
// sonido automático, aparece un botón de play. Como último recurso, usa el reproductor de Drive.
function InAppVideo({ id, title }: { id: string; title: string; key?: React.Key }) {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  // 1º Cloudflare (futbolpro.com.br, sin costo de ancho de banda), 2º Netlify como reserva, 3º Drive directo
  const sources = useMemo(() => [`https://futbolpro.com.br/video/${id}`, `/video/${id}`, `https://drive.usercontent.google.com/download?id=${id}&export=download`], [id]);
  const [srcIdx, setSrcIdx] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'tap' | 'playing' | 'iframe'>('loading');
  const [buffering, setBuffering] = useState(false);

  const tryPlay = React.useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const p = v.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (err && err.name === 'NotAllowedError') setPhase((ph) => (ph === 'playing' ? ph : 'tap'));
      });
    }
  }, []);

  useEffect(() => {
    setPhase('loading');
    const t = setTimeout(() => {
      // Sin respuesta en 12 s: prueba la siguiente fuente
      setPhase((ph) => {
        if (ph !== 'loading') return ph;
        if (srcIdx < sources.length - 1) { setSrcIdx(srcIdx + 1); return 'loading'; }
        return 'iframe';
      });
    }, 12000);
    tryPlay();
    return () => clearTimeout(t);
  }, [srcIdx, sources.length, tryPlay]);

  const handleError = () => {
    if (srcIdx < sources.length - 1) setSrcIdx(srcIdx + 1);
    else setPhase('iframe');
  };

  if (phase === 'iframe') {
    return (
      <>
        <iframe src={previewUrl(id)} title={title} allow="autoplay; fullscreen" allowFullScreen className="absolute inset-0 w-full h-full" />
        <div className="absolute top-0 right-0 w-16 h-16" aria-hidden="true" />
      </>
    );
  }

  const showPoster = phase !== 'playing';
  return (
    <>
      <video
        ref={videoRef}
        key={sources[srcIdx]}
        src={sources[srcIdx]}
        // Modo CORS: el Cloudflare responde con Access-Control-Allow-Origin y así el navegador no bloquea el video en otro dominio
        crossOrigin={srcIdx === 0 ? 'anonymous' : undefined}
        poster={`thumbs/${id}.webp`}
        title={title}
        controls={phase === 'playing'}
        autoPlay
        playsInline
        preload="auto"
        controlsList="nodownload noplaybackrate"
        disablePictureInPicture
        onLoadedData={tryPlay}
        onPlaying={() => { setPhase('playing'); setBuffering(false); }}
        onWaiting={() => setBuffering(true)}
        onCanPlay={() => setBuffering(false)}
        onError={handleError}
        className="absolute inset-0 w-full h-full object-contain bg-black"
      />
      {showPoster && (
        <img src={`thumbs/${id}.webp`} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover" />
      )}
      {phase === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
          <div className="w-12 h-12 rounded-full border-4 border-white/25 border-t-emerald-400 animate-spin" />
        </div>
      )}
      {phase === 'tap' && (
        <button
          type="button"
          onClick={() => { const v = videoRef.current; if (v) { v.muted = false; v.play().then(() => setPhase('playing')).catch(() => {}); } }}
          className="absolute inset-0 flex items-center justify-center bg-black/30"
          aria-label="Ver video"
        >
          <span className="w-20 h-20 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow-2xl">
            <Play className="w-9 h-9 ml-1" />
          </span>
        </button>
      )}
      {phase === 'playing' && buffering && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="w-10 h-10 rounded-full border-4 border-white/25 border-t-emerald-400 animate-spin" />
        </div>
      )}
    </>
  );
}

const formatDuration = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const ageRange = (v: TrainingVideo) =>
  v.ageMin === v.ageMax ? AGE_CATEGORIES[v.ageMin] : `${AGE_CATEGORIES[v.ageMin]} a ${AGE_CATEGORIES[v.ageMax]}`;

const LEVEL_STYLE: Record<Level, string> = {
  Principiante: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
  Intermedio: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  Avanzado: 'text-rose-300 border-rose-500/40 bg-rose-500/10',
};

function Chip({ active, onClick, children }: { key?: React.Key; active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-4 py-2 rounded-xl border text-sm font-semibold transition-all ${
        active
          ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
          : 'bg-zinc-900/40 border-zinc-800 text-zinc-300 hover:border-zinc-600 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

function FilterGroup({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-zinc-400 mb-3">
        <span className="text-emerald-400">{icon}</span>
        {title}
      </h4>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function DrillLibrary({ onBack }: DrillLibraryProps) {
  const [selectedAges, setSelectedAges] = useState<number[]>([]);
  const [selectedLevels, setSelectedLevels] = useState<Level[]>([]);
  const [selectedFocuses, setSelectedFocuses] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [openVideo, setOpenVideo] = useState<TrainingVideo | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('drillforge_video_favorites');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('drillforge_video_favorites', JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  const toggleFavorite = (id: string) => {
    setFavorites(prev => (prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]));
  };

  const toggle = <T,>(setter: React.Dispatch<React.SetStateAction<T[]>>, value: T) => {
    setter(prev => (prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]));
  };

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(40);
  }, [selectedAges, selectedLevels, selectedFocuses, searchQuery, showFavoritesOnly]);

  useEffect(() => {
    if (!openVideo) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenVideo(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openVideo]);

  const filteredVideos = useMemo(() => {
    const q = normalize(searchQuery.trim());
    return TRAINING_VIDEOS.filter(v => {
      const matchAge = selectedAges.length === 0 || selectedAges.some(a => a >= v.ageMin && a <= v.ageMax);
      const matchLevel = selectedLevels.length === 0 || selectedLevels.includes(v.level);
      const matchFocus = selectedFocuses.length === 0 || selectedFocuses.includes(v.focus);
      const matchSearch = !q || normalize(`${v.title} ${v.focus}`).includes(q);
      const matchFav = !showFavoritesOnly || favorites.includes(v.id);
      return matchAge && matchLevel && matchFocus && matchSearch && matchFav;
    });
  }, [selectedAges, selectedLevels, selectedFocuses, searchQuery, showFavoritesOnly, favorites]);

  const hasFilters = selectedAges.length + selectedLevels.length + selectedFocuses.length > 0 || showFavoritesOnly || !!searchQuery;
  const clearFilters = () => {
    setSelectedAges([]);
    setSelectedLevels([]);
    setSelectedFocuses([]);
    setSearchQuery('');
    setShowFavoritesOnly(false);
  };

  const filterPanel = (
    <div className="space-y-7">
      <div className="p-5 rounded-2xl border border-zinc-800 bg-zinc-900/30 text-sm text-zinc-300 leading-relaxed">
        Filtra por edad, nivel y fundamento para encontrar el video ideal para tu entrenamiento.
      </div>

      <button
        type="button"
        onClick={() => setShowFavoritesOnly(v => !v)}
        className={`w-full flex items-center justify-between px-5 py-4 rounded-2xl border text-sm font-semibold transition-all ${
          showFavoritesOnly
            ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
            : 'bg-zinc-900/30 border-zinc-800 text-zinc-200 hover:border-zinc-600'
        }`}
      >
        <span className="flex items-center gap-3">
          <Star className={`w-5 h-5 ${showFavoritesOnly ? 'fill-amber-400 text-amber-400' : ''}`} />
          Mis Favoritos
        </span>
        <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">{favorites.length}</span>
      </button>

      <FilterGroup icon={<Users className="w-4 h-4" />} title="Categoría (edad)">
        {AGE_CATEGORIES.map((age, i) => (
          <Chip key={age} active={selectedAges.includes(i)} onClick={() => toggle(setSelectedAges, i)}>{age}</Chip>
        ))}
      </FilterGroup>

      <FilterGroup icon={<BarChart3 className="w-4 h-4" />} title="Dificultad técnica">
        {LEVELS.map(level => (
          <Chip key={level} active={selectedLevels.includes(level)} onClick={() => toggle(setSelectedLevels, level)}>{level}</Chip>
        ))}
      </FilterGroup>

      <FilterGroup icon={<Filter className="w-4 h-4" />} title="Enfoque del entrenamiento">
        {FOCUSES.map(focus => (
          <Chip key={focus} active={selectedFocuses.includes(focus)} onClick={() => toggle(setSelectedFocuses, focus)}>{focus}</Chip>
        ))}
      </FilterGroup>

      {hasFilters && (
        <button
          type="button"
          onClick={clearFilters}
          className="w-full px-4 py-3 rounded-xl border border-zinc-800 text-xs font-bold uppercase tracking-wider text-zinc-400 hover:text-white hover:border-zinc-600 transition-all"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row min-h-screen lg:h-screen bg-[#050a07] font-sans text-slate-200 selection:bg-emerald-500/30 lg:overflow-hidden">

      {/* Desktop filters */}
      <aside className="hidden lg:block w-[340px] flex-shrink-0 bg-[#030604] border-r border-zinc-800/60 h-screen p-7 overflow-y-auto custom-scrollbar">
        {filterPanel}
      </aside>

      <main className="flex-1 flex flex-col lg:h-screen lg:overflow-hidden">

        <header className="flex-shrink-0 border-b border-zinc-800/60 bg-[#070c09] p-5 lg:px-8 lg:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 z-10 relative">
          <div>
            <button onClick={onBack} className="text-zinc-400 hover:text-white transition-colors flex items-center gap-1 text-xs font-semibold uppercase tracking-wider mb-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Volver al Panel
            </button>
            <h2 className="text-2xl font-display font-bold text-white tracking-tight">Biblioteca de Videos</h2>
            <p className="text-xs text-zinc-400 font-medium mt-0.5">
              Mostrando {filteredVideos.length} de {TRAINING_VIDEOS.length} videos de entrenamiento
            </p>
          </div>
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500" />
            <input
              type="text"
              placeholder="Buscar video por nombre o fundamento..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all placeholder:text-zinc-500 text-white font-medium"
            />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 pb-28 lg:pb-8 lg:p-8 custom-scrollbar">
          {/* Mobile filters */}
          <div className="lg:hidden mb-6">{filterPanel}</div>

          {filteredVideos.length > 0 ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 lg:gap-4">
                {filteredVideos.slice(0, visibleCount).map(v => {
                  const fav = favorites.includes(v.id);
                  return (
                    <div
                      key={v.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setOpenVideo(v)}
                      onKeyDown={(e) => e.key === 'Enter' && setOpenVideo(v)}
                      className="group bg-zinc-900/50 border border-zinc-800/80 hover:border-emerald-500/40 rounded-2xl overflow-hidden transition-all cursor-pointer flex flex-col"
                    >
                      <div className="relative aspect-[3/4] bg-zinc-950 overflow-hidden">
                        <ThumbImage id={v.id} />
                        <span className="absolute top-2.5 left-2.5 px-2 py-1 rounded-md bg-emerald-500 text-black text-[10px] font-black uppercase tracking-wider">
                          {v.focus}
                        </span>
                        <button
                          type="button"
                          aria-label={fav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                          onClick={(e) => { e.stopPropagation(); toggleFavorite(v.id); }}
                          className="absolute top-2 right-2 w-9 h-9 rounded-lg bg-white/90 flex items-center justify-center shadow"
                        >
                          <Star className={`w-4 h-4 ${fav ? 'fill-amber-400 text-amber-500' : 'text-zinc-700'}`} />
                        </button>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-12 h-12 rounded-full bg-black/55 backdrop-blur-sm flex items-center justify-center group-hover:bg-emerald-500 group-hover:text-black transition-colors">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </div>
                        </div>
                        <span className="absolute bottom-2.5 right-2.5 px-1.5 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-bold font-mono">
                          {formatDuration(v.dur)}
                        </span>
                      </div>
                      <div className="p-3 lg:p-3.5 flex flex-col gap-2 flex-1">
                        <p className="text-sm font-bold text-white leading-snug line-clamp-2">{v.title}</p>
                        <div className="flex flex-wrap gap-1.5 mt-auto">
                          <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-wide ${LEVEL_STYLE[v.level]}`}>{v.level}</span>
                          <span className="px-2 py-0.5 rounded-md border border-zinc-700 bg-zinc-800/60 text-[10px] font-semibold text-zinc-300">{ageRange(v)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {filteredVideos.length > visibleCount && (
                <div className="mt-10 mb-6 flex justify-center">
                  <button
                    onClick={() => setVisibleCount(prev => prev + 40)}
                    className="px-8 py-3.5 bg-zinc-900/80 border border-zinc-800 text-emerald-400 font-bold rounded-xl hover:bg-zinc-800 hover:border-emerald-500/40 transition-all"
                  >
                    Cargar más videos ({filteredVideos.length - visibleCount} restantes)
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center max-w-md mx-auto py-16">
              <div className="w-20 h-20 bg-zinc-900/50 text-emerald-500/50 flex items-center justify-center rounded-full mb-6 border border-zinc-800/80">
                {showFavoritesOnly ? <Star className="w-8 h-8 fill-amber-500 text-amber-500" /> : <Search className="w-8 h-8" />}
              </div>
              <h3 className="text-2xl font-display font-bold text-white mb-2">
                {showFavoritesOnly && favorites.length === 0 ? 'Ningún video favorito' : 'Ningún video encontrado'}
              </h3>
              <p className="text-zinc-400 leading-relaxed mb-6">
                {showFavoritesOnly && favorites.length === 0
                  ? 'Toca la estrella de un video para guardarlo en tus favoritos.'
                  : 'Prueba otros filtros u otra búsqueda.'}
              </p>
              <button
                onClick={clearFilters}
                className="px-5 py-2.5 bg-zinc-900 border border-zinc-800 text-emerald-400 font-bold rounded-xl hover:bg-zinc-800 transition-all text-sm"
              >
                Ver todos los videos
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Video player */}
      {openVideo && (
        <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3" onClick={() => setOpenVideo(null)}>
          <div className="w-full max-w-md bg-[#070c09] border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="text-base font-bold text-white leading-snug">{openVideo.title}</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {openVideo.focus} · {openVideo.level} · {ageRange(openVideo)} · {formatDuration(openVideo.dur)}
                </p>
              </div>
              <button type="button" aria-label="Cerrar" onClick={() => setOpenVideo(null)} className="w-9 h-9 shrink-0 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4">
              <div className="relative bg-black rounded-xl overflow-hidden mx-auto aspect-[9/16] max-h-[62vh]">
{PREVIEW_BUILD ? (
                  <a
                    href={`https://drive.google.com/file/d/${openVideo.id}/view`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group absolute inset-0 flex flex-col items-center justify-center gap-3 text-white"
                  >
                    <ThumbImage id={openVideo.id} />
                    <span className="relative z-10 w-16 h-16 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow-2xl">
                      <Play className="w-7 h-7 ml-1" />
                    </span>
                    <span className="relative z-10 text-xs font-bold bg-black/70 px-3 py-1.5 rounded-lg">Ver video (se abre en otra pestaña)</span>
                  </a>
                ) : (
                  <InAppVideo key={openVideo.id} id={openVideo.id} title={openVideo.title} />
                )}
              </div>
            </div>
            <div className="p-4">
              <button
                type="button"
                onClick={() => toggleFavorite(openVideo.id)}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-extrabold"
              >
                <Star className={`w-4 h-4 ${favorites.includes(openVideo.id) ? 'fill-black' : ''}`} />
                {favorites.includes(openVideo.id) ? 'En favoritos' : 'Guardar en favoritos'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
