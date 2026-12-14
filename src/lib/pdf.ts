import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { logger } from './logger';
import { LOGO_BASE64 } from './logoData';
import { getSettings } from './settingsStore';
import { isActiveStatus } from './athleteStore';
import { renderPlayerCard, cardStats, overallRating } from './playerCard';

// Finance statuses are stored in Portuguese ('Pago', 'Pendente'); PDFs are read by Spanish-speaking parents
function financeStatusLabel(status?: string): string {
  if (status === 'Pago' || status === 'Pagado') return 'Pagado';
  if (status === 'Atrasado') return 'Atrasado';
  return 'Pendiente';
}

// Configuración estándar
function createPDF(title: string) {
  const doc = new jsPDF();
  doc.setFont('helvetica');
  // Header
  doc.setFillColor(5, 10, 7); // zinc-950
  doc.rect(0, 0, 210, 30, 'F');
  
  const settings = getSettings();
  const brandName = (settings.schoolName || '').trim() || 'FútbolPro';
  const brandLogo = settings.schoolLogo || LOGO_BASE64;
  if (brandLogo) {
    try {
      const props = doc.getImageProperties(brandLogo);
      const ratio = props.width / props.height;
      const w = ratio >= 1 ? 22 : 22 * ratio;
      const h = ratio >= 1 ? 22 / ratio : 22;
      doc.addImage(brandLogo, 'PNG', 12 + (22 - w) / 2, 4 + (22 - h) / 2, w, h);
    } catch (e) {
      logger.error('system', 'Error rendering logo in PDF', e);
    }
  }

  doc.setTextColor(52, 211, 153); // emerald-400
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(brandName.length > 22 ? 14 : brandName.length > 14 ? 17 : 20);
  doc.text(brandName, 38, 19, { maxWidth: 95 });
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(title, 195, 20, { align: 'right' });
  
  return doc;
}

export function generateDrillPDF(drill: any) {
  const doc = createPDF('Informe de Entrenamiento');
  
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(drill.title || 'Ejercicio Sin Nombre', 15, 45);
  
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Duración: ${drill.durationMinutes || drill.duration || 'N/A'} min`, 15, 55);
  doc.text(`Dificultad: ${drill.difficulty || drill.intensity || 'N/A'}`, 80, 55);
  
  doc.setFont('helvetica', 'bold');
  doc.text('Objetivos y Descripción:', 15, 70);
  doc.setFont('helvetica', 'normal');
  const splitObj = doc.splitTextToSize(drill.description || '', 180);
  doc.text(splitObj, 15, 78);
  
  let startY = 80 + (splitObj.length * 6) + 10;
  
  if (drill.setup && drill.setup.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Organización / Material:', 15, startY);
    doc.setFont('helvetica', 'normal');
    drill.setup.forEach((s: string, i: number) => {
      doc.text(`\u2022 ${s}`, 20, startY + 8 + (i * 6));
    });
    startY += 15 + (drill.setup.length * 6);
  }

  const stepsList = drill.instructions || drill.steps || [];
  if (stepsList && stepsList.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Ejecución paso a paso:', 15, startY);
    doc.setFont('helvetica', 'normal');
    stepsList.forEach((s: string, i: number) => {
      const splitStep = doc.splitTextToSize(`${i+1}. ${s}`, 175);
      doc.text(splitStep, 15, startY + 8);
      startY += 4 + (splitStep.length * 6);
    });
  }

  if (drill.coachingPoints && drill.coachingPoints.length > 0) {
    startY += 6;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(16, 185, 129);
    doc.text('Puntos Clave de Corrección:', 15, startY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 60);
    drill.coachingPoints.forEach((s: string, i: number) => {
      doc.text(`\u2022 ${s}`, 20, startY + 8 + (i * 6));
    });
  }

  doc.save(`Ejercicio_${(drill.title || 'drill').replace(/\s+/g, '_')}.pdf`);
}

export function generateFinancePDF(transactions: any[], totalBalance: number) {
  const doc = createPDF('Informe Financiero');
  
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  const currencyCode = getSettings().currencyCode;
  doc.text(`Saldo Total: ${currencyCode} ${totalBalance.toFixed(2)}`, 15, 45);
  
  const tableData = transactions.map(t => [
    t.date,
    t.desc,
    t.type === 'in' ? 'Ingreso' : 'Gasto',
    `${currencyCode} ${Math.abs(t.amount).toFixed(2)}`
  ]);

  autoTable(doc, {
    startY: 55,
    head: [['Fecha', 'Descripción', 'Tipo', 'Monto']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [5, 10, 7], textColor: [255,255,255] },
    columnStyles: {
      0: { cellWidth: 30 },
      2: { cellWidth: 30, textColor: [0, 0, 0] },
      3: { cellWidth: 35, halign: 'right' },
    },
    didParseCell: function(data) {
      if (data.section === 'body' && data.column.index === 2) {
         if (data.cell.raw === 'Ingreso' || data.cell.raw === 'Receita') {
            data.cell.styles.textColor = [16, 185, 129]; // emerald-500
         } else {
            data.cell.styles.textColor = [244, 63, 94]; // rose-500
         }
      }
    }
  });

  doc.save(`Informe_Financiero.pdf`);
}

export function generateSessionPDF(sessionData: any[], metadata?: { title: string; category: string; duration: string }) {
  const doc = createPDF('Planificación de Sesión');
  
  const title = metadata?.title || 'Planificación de Sesión de Entrenamiento';
  const category = metadata?.category || 'Sub-15';
  const duration = metadata?.duration || '90 minutos';
  
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  
  const splitTitle = doc.splitTextToSize(title, 180);
  doc.text(splitTitle, 15, 45);
  
  let startY = 45 + (splitTitle.length * 6);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Fecha: ${new Date().toLocaleDateString('es-ES')}`, 15, startY);
  doc.text(`Categoría: ${category}`, 75, startY);
  doc.text(`Duración Total: ${duration}`, 135, startY);

  const tableData = sessionData.map((part, index) => {
    const drillDuration = part.durationMinutes ? `${part.durationMinutes} min` : (part.duration || 'N/A');
    const desc = part.description || part.desc || 'Sin descripción adicional.';
    return [
      `${index + 1}`,
      part.type || 'N/A',
      part.title || 'N/A',
      drillDuration,
      desc
    ];
  });
  
  autoTable(doc, {
    startY: startY + 6,
    head: [['#', 'Tipo', 'Ejercicio (Título)', 'Duración', 'Descripción / Enfoque']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [5, 10, 7], textColor: [255, 255, 255], fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 25 },
      2: { cellWidth: 45, fontStyle: 'bold' },
      3: { cellWidth: 20 },
      4: { cellWidth: 90 }
    },
    styles: { overflow: 'linebreak', fontSize: 9 }
  });

  const sanitizedTitle = title.replace(/\s+/g, '_').substring(0, 30);
  doc.save(`Sesion_${sanitizedTitle}.pdf`);
}

function getCircularImageDataUrl(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 300;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(dataUrl);

        // Circular clip
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();

        // Calculate aspect ratio cover
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function generateAthleteReportPDF(athlete: any) {
  const doc = new jsPDF();
  doc.setFont('helvetica');
  const settings = getSettings();
  const brandName = (settings.schoolName || '').trim() || 'FútbolPro';
  const brandLogo = settings.schoolLogo || LOGO_BASE64;
  const overall = overallRating(athlete);
  const stats = cardStats(athlete);
  const NAMES: Record<string, string> = { speed: 'Velocidad', passing: 'Pase y control', shooting: 'Definición', agility: 'Agilidad', tactics: 'Táctica', tackling: 'Recuperación' };
  const hist: any[] = Array.isArray(athlete.presenceHistory) ? athlete.presenceHistory : [];
  const presentCount = hist.filter((h) => h.present).length;
  const attendance = hist.length ? Math.round((presentCount / hist.length) * 100) : null;
  const EMERALD: [number, number, number] = [16, 185, 129];

  // ---------- Encabezado oscuro con la cartita ----------
  doc.setFillColor(5, 10, 7);
  doc.rect(0, 0, 210, 112, 'F');
  doc.setFillColor(...EMERALD);
  doc.rect(0, 112, 210, 1.6, 'F');

  if (brandLogo) {
    try {
      const props = doc.getImageProperties(brandLogo);
      const r = props.width / props.height;
      const w = r >= 1 ? 12 : 12 * r, h = r >= 1 ? 12 / r : 12;
      doc.addImage(brandLogo, 'PNG', 12 + (12 - w) / 2, 7 + (12 - h) / 2, w, h);
    } catch (e) { logger.error('system', 'Error rendering logo in PDF', e); }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(52, 211, 153);
  doc.text(brandName, 27, 15, { maxWidth: 100 });
  doc.setFontSize(9);
  doc.setTextColor(161, 161, 170);
  doc.text('INFORME DE EVOLUCIÓN DEL JUGADOR', 198, 15, { align: 'right' });

  try {
    const card = await renderPlayerCard(athlete, 1);
    doc.addImage(card, 'PNG', 12, 22, 62, 86.8);
  } catch (e) { logger.error('system', 'Error rendering player card in PDF', e); }

  const rx = 84;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(athlete.name && athlete.name.length > 22 ? 19 : 24);
  doc.text(athlete.name || 'Jugador', rx, 36, { maxWidth: 114 });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(161, 161, 170);
  const birth = athlete.birthDate ? ` · Nac. ${athlete.birthDate.split('-').reverse().join('/')}` : '';
  doc.text(`${athlete.category || ''} · ${athlete.position || ''}${birth}`, rx, 44, { maxWidth: 114 });

  // Tres indicadores grandes
  const tiles = [
    { label: 'MEDIA GENERAL', value: String(overall), color: EMERALD },
    { label: 'ASISTENCIA', value: attendance === null ? '—' : `${attendance}%`, color: [96, 165, 250] as [number, number, number] },
    { label: 'EVOLUCIÓN', value: `+${athlete.evolution || 0}%`, color: [251, 191, 36] as [number, number, number] },
  ];
  tiles.forEach((t, i) => {
    const tx = rx + i * 38.5;
    doc.setFillColor(24, 24, 27);
    doc.setDrawColor(39, 39, 42);
    doc.roundedRect(tx, 54, 35, 30, 3, 3, 'FD');
    doc.setFillColor(...t.color);
    doc.rect(tx + 3, 57, 8, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(255, 255, 255);
    doc.text(t.value, tx + 3, 73);
    doc.setFontSize(6.5);
    doc.setTextColor(161, 161, 170);
    doc.text(t.label, tx + 3, 80);
  });

  // Asistencia: últimos entrenamientos
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(161, 161, 170);
  doc.text(hist.length ? `ÚLTIMOS ${Math.min(hist.length, 16)} ENTRENAMIENTOS` : 'ASISTENCIA', rx, 93);
  const last = hist.slice(-16);
  if (last.length) {
    last.forEach((h, i) => {
      if (h.present) doc.setFillColor(...EMERALD); else doc.setFillColor(244, 63, 94);
      doc.circle(rx + 3 + i * 7, 99, 2.4, 'F');
    });
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(113, 113, 122);
    doc.text('Sin registros de asistencia todavía.', rx, 99);
  }

  // ---------- Habilidades: radar + barras ----------
  doc.setTextColor(9, 9, 11);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('Habilidades', 14, 128);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(113, 113, 122);
  doc.text('Evaluación del entrenador de 0 a 100', 14, 134);

  const cx = 54, cy = 184, R = 33;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / stats.length;
    return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v];
  };
  doc.setLineWidth(0.25);
  doc.setDrawColor(212, 212, 216);
  [0.25, 0.5, 0.75, 1].forEach((lvl) => {
    for (let i = 0; i < stats.length; i++) {
      const [x1, y1] = pt(i, lvl), [x2, y2] = pt((i + 1) % stats.length, lvl);
      doc.line(x1, y1, x2, y2);
    }
  });
  for (let i = 0; i < stats.length; i++) { const [x1, y1] = pt(i, 1); doc.line(cx, cy, x1, y1); }
  const poly = stats.map((s, i) => pt(i, s.value / 100));
  const deltas = poly.slice(1).map((p, i) => [p[0] - poly[i][0], p[1] - poly[i][1]]);
  try {
    const GState = (doc as any).GState;
    doc.setGState(new GState({ opacity: 0.35 }));
    doc.setFillColor(...EMERALD);
    doc.lines(deltas, poly[0][0], poly[0][1], [1, 1], 'F', true);
    doc.setGState(new GState({ opacity: 1 }));
  } catch { /* sin transparencia: solo el contorno */ }
  doc.setDrawColor(...EMERALD);
  doc.setLineWidth(0.9);
  doc.lines(deltas, poly[0][0], poly[0][1], [1, 1], 'S', true);
  poly.forEach(([x, y]) => { doc.setFillColor(...EMERALD); doc.circle(x, y, 1.1, 'F'); });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(63, 63, 70);
  stats.forEach((s, i) => {
    const [x, y] = pt(i, 1.22);
    doc.text(`${s.label} ${s.value}`, x, y + 1, { align: 'center' });
  });

  const bx = 104, bw = 92;
  stats.forEach((s, i) => {
    const by = 156 + i * 11;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(39, 39, 42);
    doc.text(NAMES[s.key] || s.label, bx, by);
    doc.text(String(s.value), bx + bw, by, { align: 'right' });
    doc.setFillColor(228, 228, 231);
    doc.roundedRect(bx, by + 1.8, bw, 2.8, 1.4, 1.4, 'F');
    const col: [number, number, number] = s.value >= 80 ? EMERALD : s.value >= 65 ? [251, 191, 36] : [244, 63, 94];
    doc.setFillColor(...col);
    doc.roundedRect(bx, by + 1.8, Math.max(3, (bw * s.value) / 100), 2.8, 1.4, 1.4, 'F');
  });

  // ---------- Comentarios del entrenador ----------
  let y = 234;
  const box = (title: string, text: string, fill: [number, number, number], accent: [number, number, number]) => {
    doc.setFontSize(10);
    const lines = doc.splitTextToSize(text, 172);
    const h = 13 + lines.length * 4.8;
    doc.setFillColor(...fill);
    doc.roundedRect(14, y, 182, h, 3, 3, 'F');
    doc.setFillColor(...accent);
    doc.rect(14, y, 1.6, h, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...accent);
    doc.text(title, 20, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(39, 39, 42);
    doc.text(lines, 20, y + 13);
    y += h + 5;
  };
  box(`Lo que más mejoró (+${athlete.evolution || 0}%)`, athlete.evolutionComment || 'Progreso constante en el desarrollo general.', [236, 253, 245], [5, 150, 105]);
  box('Próximo objetivo', athlete.attenComment || 'Mantener el enfoque en la planificación deportiva.', [255, 241, 242], [225, 29, 72]);

  // ---------- Pie ----------
  doc.setDrawColor(228, 228, 231);
  doc.setLineWidth(0.3);
  doc.line(14, 282, 196, 282);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(113, 113, 122);
  const finance = athlete.finance || {};
  const status = !athlete.status || isActiveStatus(athlete.status) ? 'Activo' : 'Inactivo';
  const fee = finance.amount ? ` · Cuota: ${financeStatusLabel(finance.status)} (${finance.amount})` : '';
  doc.text(`Registro: ${status}${fee}`, 14, 288);
  doc.text(`${brandName} · ${new Date().toLocaleDateString('es')}`, 196, 288, { align: 'right' });

  doc.save(`Informe_${(athlete.name || 'jugador').replace(/\s+/g, '_')}.pdf`);
}

export function generateCategoryAttendancePDF(category: string, athletes: any[]) {
  const doc = createPDF('Asistencia de Jugadores');
  
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`Informe de Asistencia Mensual - Categoría: ${category}`, 15, 45);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Generado el: ${new Date().toLocaleDateString('es-ES')}`, 15, 52);

  const tableData = athletes.map(a => {
    const history = a.presenceHistory || [];
    const total = history.length;
    const presents = history.filter((h: any) => h.present).length;
    const absents = total - presents;
    const percentage = total > 0 ? `${Math.round((presents / total) * 100)}%` : '100%';
    
    return [
      a.name,
      a.position,
      `${presents} sesiones`,
      `${absents} faltas`,
      percentage
    ];
  });

  autoTable(doc, {
    startY: 58,
    head: [['Jugador', 'Posición', 'Asistencias', 'Faltas', 'Rendimiento %']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [5, 10, 7] }
  });

  doc.save(`Asistencia_${category.replace(/\s+/g, '_')}.pdf`);
}

export function generateCategoryEvolutionPDF(category: string, athletes: any[]) {
  const doc = createPDF('Evolución Técnica General');
  
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`Métricas de Evolución Técnica - Categoría: ${category}`, 15, 45);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Análisis de Competencias y Rendimiento de la Plantilla`, 15, 52);

  const tableData = athletes.map(a => {
    const ratings = a.ratings || { speed: 70, passing: 70, shooting: 70, agility: 70, tactics: 70, tackling: 70 };
    const avg = ((ratings.speed + ratings.passing + ratings.shooting + ratings.agility + ratings.tactics + ratings.tackling) / 6).toFixed(1);
    
    return [
      a.name,
      `${ratings.speed}`,
      `${ratings.passing}`,
      `${ratings.shooting}`,
      `${ratings.agility}`,
      `${ratings.tactics}`,
      `${ratings.tackling}`,
      `${avg}`
    ];
  });

  autoTable(doc, {
    startY: 58,
    head: [['Jugador', 'Velocidad', 'Pase', 'Tiro', 'Agilidad', 'Táctica', 'Recuperación', 'Promedio']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [5, 10, 7] },
    columnStyles: {
      7: { fontStyle: 'bold' }
    }
  });

  doc.save(`Evolucion_Plantilla_${category.replace(/\s+/g, '_')}.pdf`);
}

export function generateCategoryBillingPDF(category: string, athletes: any[]) {
  const doc = createPDF('Informe de Cobros y Cuotas');
  
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`Informe de Pagos CRM - Categoría: ${category}`, 15, 45);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Estado consolidado de cuotas mensuales`, 15, 52);

  const currencyCode = getSettings().currencyCode;
  const tableData = athletes.map(a => {
    const finance = a.finance || { responsible: 'N/A', dueDate: '10/06/2026', amount: `${currencyCode} 150.00`, status: 'Pagado' };
    return [
      a.name,
      finance.responsible,
      finance.dueDate,
      finance.amount,
      financeStatusLabel(finance.status)
    ];
  });

  autoTable(doc, {
    startY: 58,
    head: [['Jugador', 'Tutor / Responsable', 'Vencimiento', 'Monto Cuota', 'Estado de Pago']],
    body: tableData,
    theme: 'grid',
    headStyles: { fillColor: [5, 10, 7] },
    didParseCell: function(data) {
      if (data.section === 'body' && data.column.index === 4) {
        if (data.cell.raw === 'Atrasado' || data.cell.raw === 'Pendiente') {
          data.cell.styles.textColor = [244, 63, 94]; // rose-500
        } else if (data.cell.raw === 'Pagado' || data.cell.raw === 'Pago') {
          data.cell.styles.textColor = [16, 185, 129]; // emerald-500
        } else {
          data.cell.styles.textColor = [245, 158, 11]; // amber-500
        }
      }
    }
  });

  doc.save(`Financiero_CRM_${category.replace(/\s+/g, '_')}.pdf`);
}
