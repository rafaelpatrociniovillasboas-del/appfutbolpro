import React, { useRef, useState } from 'react';
import { Upload, Trash2, Check, Shield, FileText, Smartphone, ImagePlus } from 'lucide-react';
import { useSettings } from '../lib/useSettings';
import { updateSettings } from '../lib/settingsStore';
import { useToast } from './Toast';

const MAX_SIDE = 320;

/** Reduce la imagen subida a un PNG pequeño (mantiene la transparencia). */
function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode'));
      img.onload = () => {
        const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('canvas'));
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function SchoolBrandingModule() {
  const settings = useSettings();
  const [name, setName] = useState(settings.schoolName || '');
  const [logo, setLogo] = useState(settings.schoolLogo || '');
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { addToast } = useToast();
  const showToast = addToast;

  const dirty = name.trim() !== (settings.schoolName || '') || logo !== (settings.schoolLogo || '');

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Elige una imagen (PNG, JPG o WEBP).', 'error');
      return;
    }
    setLoading(true);
    try {
      setLogo(await resizeImage(file));
    } catch {
      showToast('No se pudo leer esa imagen. Prueba con otra.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const save = () => {
    updateSettings({ schoolName: name.trim().slice(0, 40), schoolLogo: logo });
    showToast('¡Listo! La marca de tu escuelita quedó guardada.', 'success');
  };

  const previewLogo = logo || 'img/logo-futbol-pro.png';
  const previewName = name.trim() || 'Nombre de tu escuelita';

  return (
    <div className="p-6 pb-24 lg:pb-12 lg:p-10 font-sans max-w-5xl mx-auto h-full overflow-y-auto">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-3">
          <Shield className="w-3.5 h-3.5" />
          <span>Mi Escuelita</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-display font-black text-white tracking-tight">
          Pon el logo y el nombre de tu escuelita
        </h1>
        <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
          Aparecen arriba en el app y en el encabezado de los PDF de entrenamientos e informes que les entregas a los papás.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Formulario */}
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 space-y-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-3">Logo de la escuelita</label>
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
                {logo ? (
                  <img src={logo} alt="Logo" className="w-full h-full object-contain" />
                ) : (
                  <ImagePlus className="w-8 h-8 text-zinc-600" />
                )}
              </div>
              <div className="flex flex-col gap-2">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} data-testid="logo-input" />
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-bold transition-colors disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  {loading ? 'Cargando...' : logo ? 'Cambiar logo' : 'Subir logo'}
                </button>
                {logo && (
                  <button
                    onClick={() => setLogo('')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-zinc-400 hover:text-red-400 text-xs font-semibold transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Quitar logo
                  </button>
                )}
              </div>
            </div>
            <p className="text-xs text-zinc-500 mt-3">Consejo: usa una imagen cuadrada, de preferencia con fondo transparente (PNG).</p>
          </div>

          <div>
            <label htmlFor="school-name" className="block text-xs font-bold uppercase tracking-widest text-zinc-400 mb-3">Nombre de la escuelita</label>
            <input
              id="school-name"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={40}
              placeholder="Ej.: Escuelita Cracks del Futuro"
              className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500/60 rounded-xl px-4 py-3 text-white placeholder:text-zinc-600 outline-none transition-colors"
            />
            <p className="text-xs text-zinc-500 mt-2">{name.length}/40 caracteres</p>
          </div>

          <button
            onClick={save}
            disabled={!dirty}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black transition-colors disabled:bg-zinc-800 disabled:text-zinc-500"
          >
            <Check className="w-5 h-5" /> {dirty ? 'Guardar' : 'Guardado'}
          </button>
        </div>

        {/* Vista previa */}
        <div className="space-y-4">
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-400 mb-4">
              <Smartphone className="w-4 h-4" /> Parte superior del app
            </div>
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center bg-white/5 shrink-0">
                <img src={previewLogo} alt="" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-black text-white truncate">{previewName}</div>
                <div className="text-[10px] text-zinc-500">con Fútbol<span className="text-emerald-500">Pro</span></div>
              </div>
            </div>
          </div>

          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-400 mb-4">
              <FileText className="w-4 h-4" /> Encabezado de los PDF
            </div>
            <div className="bg-white rounded-xl overflow-hidden">
              <div className="bg-[#050a07] px-4 py-3 flex items-center gap-3">
                <img src={previewLogo} alt="" className="w-9 h-9 object-contain" />
                <span className="font-bold text-emerald-400 truncate">{previewName}</span>
                <span className="ml-auto text-white text-xs whitespace-nowrap">Informe de Entrenamiento</span>
              </div>
              <div className="p-4 space-y-2">
                <div className="h-2.5 w-2/3 bg-zinc-200 rounded" />
                <div className="h-2 w-full bg-zinc-100 rounded" />
                <div className="h-2 w-5/6 bg-zinc-100 rounded" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
