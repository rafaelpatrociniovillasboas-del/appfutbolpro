// Datos del "Ambiente de prueba" (login de invitado).
// Todo aquí es ficticio: nombres inventados y rostros generados por IA (img/demo).
// Cada registro lleva `demo: true` para nunca mezclarse con la cuenta real de un cliente.

export const DEMO_UID = 'guest_trainer_99';

// Generador pseudoaleatorio con semilla fija: el modo de prueba siempre es igual
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
const br = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Índices de las fotos (1..48) que muestran niñas
const GIRL_PHOTOS = new Set([3, 7, 9, 15, 22, 24, 29, 35, 39, 46, 48]);

const BOY_NAMES = ['Mateo', 'Santiago', 'Sebastián', 'Diego', 'Thiago', 'Nicolás', 'Emiliano', 'Joaquín', 'Lucas', 'Benjamín', 'Tomás', 'Martín', 'Samuel', 'Gael', 'Bruno', 'Felipe', 'Agustín', 'Valentín', 'Iker', 'Leonardo', 'Daniel', 'Gabriel', 'Facundo', 'Maximiliano', 'Alejandro', 'Julián', 'Andrés', 'Ignacio', 'Rodrigo', 'Emilio', 'Franco', 'Bautista', 'Dylan', 'Ian', 'Axel', 'Lautaro', 'Thomas'];
const GIRL_NAMES = ['Valentina', 'Sofía', 'Camila', 'Isabella', 'Mía', 'Martina', 'Lucía', 'Renata', 'Emilia', 'Victoria', 'Antonella'];
const SURNAMES = ['García', 'Rodríguez', 'Martínez', 'López', 'González', 'Pérez', 'Sánchez', 'Ramírez', 'Torres', 'Flores', 'Rivera', 'Gómez', 'Díaz', 'Morales', 'Reyes', 'Castro', 'Ortiz', 'Romero', 'Herrera', 'Medina', 'Aguilar', 'Vargas', 'Rojas', 'Mendoza', 'Silva', 'Navarro', 'Cabrera', 'Fernández'];
const PARENTS_M = ['Marcos', 'Ricardo', 'Fernando', 'Andrés', 'Javier', 'Pablo', 'Alejandro', 'Rodrigo', 'Gustavo', 'Sergio', 'Hernán', 'Raúl'];
const PARENTS_F = ['Carla', 'Patricia', 'Julieta', 'Fernanda', 'Gabriela', 'Verónica', 'Paola', 'Vanesa', 'Adriana', 'Silvia', 'Luciana', 'Mariana'];

const CATEGORIES: { cat: string; age: [number, number] }[] = [
  { cat: 'Sub-9', age: [8, 9] },
  { cat: 'Sub-11', age: [10, 11] },
  { cat: 'Sub-13', age: [12, 13] },
  { cat: 'Sub-15', age: [14, 15] },
  { cat: 'Sub-17', age: [16, 17] },
];
const FEES: Record<string, number> = { 'Sub-9': 30, 'Sub-11': 32, 'Sub-13': 35, 'Sub-15': 40, 'Sub-17': 45 };
const POSITIONS = ['Arquero', 'Lateral Derecho', 'Defensa Central', 'Defensa Central', 'Lateral Izquierdo', 'Volante de Contención', 'Mediocampista', 'Enganche', 'Extremo Derecho', 'Extremo Izquierdo', 'Delantero Centro'];

const GOOD = [
  'Evolución clara en la definición después del microciclo de tiros de media distancia.',
  'Gran lectura de juego y pases cortos bajo presión. Referente técnico de la categoría.',
  'Mejoró mucho el control orientado y la toma de decisiones en el último mes.',
  'Muy comprometido en los entrenamientos y con gran resistencia física.',
  'Liderazgo positivo en el grupo y comunicación constante en la cancha.',
  'Arranque fuerte y gambeta corta eficaz en el 1v1 por la banda.',
  'Reflejos rápidos y buenas salidas del arco en balones cruzados.',
  'Posicionamiento defensivo constante y buen juego aéreo.',
];
const ATTENTION = [
  'Trabajar la pierna menos hábil en ejercicios de pase y definición.',
  'Mejorar el posicionamiento sin balón en la transición defensiva.',
  'Necesita más intensidad en el repliegue tras perder el balón.',
  'Reforzar la condición física: se sugiere circuito de resistencia 2 veces por semana.',
  'Ajustar el tiempo de entrada en el duelo 1v1; se tira demasiado pronto.',
  'Levantar la cabeza antes de recibir para escanear la cancha.',
];

function trainingDates(count: number): Date[] {
  // Lunes, miércoles y viernes, hacia atrás desde hoy
  const out: Date[] = [];
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  while (out.length < count) {
    d.setDate(d.getDate() - 1);
    const wd = d.getDay();
    if (wd === 1 || wd === 3 || wd === 5) out.push(new Date(d));
  }
  return out.reverse();
}

export function buildDemoAthletes() {
  const r = rng(2026);
  let cur = '$';
  try {
    const st = JSON.parse(localStorage.getItem('futbolpro_settings_v1') || '{}');
    if (st && typeof st.currencyCode === 'string' && st.currencyCode) cur = st.currencyCode;
  } catch (e) {}
  const now = new Date();
  const dates = trainingDates(16);
  const athletes: any[] = [];
  let gi = 0, bi = 0;

  for (let i = 1; i <= 48; i++) {
    const girl = GIRL_PHOTOS.has(i);
    const first = girl ? GIRL_NAMES[gi++ % GIRL_NAMES.length] : BOY_NAMES[bi++ % BOY_NAMES.length];
    const surname = SURNAMES[Math.floor(r() * SURNAMES.length)];
    const catInfo = CATEGORIES[(i - 1) % CATEGORIES.length];
    const age = catInfo.age[0] + (r() < 0.5 ? 0 : 1);
    const birth = new Date(now.getFullYear() - age, Math.floor(r() * 12), 1 + Math.floor(r() * 27));
    const attendanceRate = 0.7 + r() * 0.28;
    const presenceHistory = dates.map((d) => ({ date: br(d), present: r() < attendanceRate }));
    const base = 58 + Math.floor(r() * 25);
    const rate = () => Math.min(97, Math.max(45, base + Math.floor(r() * 22) - 8));
    const parentFirst = r() < 0.55 ? PARENTS_F[Math.floor(r() * PARENTS_F.length)] : PARENTS_M[Math.floor(r() * PARENTS_M.length)];

    // Cuotas: la mayoría al día, algunas pendientes y pocas atrasadas
    const roll = r();
    const status = i === 2 || i === 4 ? 'Ativo' : 'Ativo';
    let finStatus: 'Pago' | 'Pendente' | 'Atrasado' = 'Pago';
    let dueDay = 5 + Math.floor(r() * 6);
    if (roll > 0.88) { finStatus = 'Atrasado'; dueDay = Math.max(1, Math.min(now.getDate() - 1, 10)); }
    else if (roll > 0.72) { finStatus = 'Pendente'; dueDay = Math.min(28, Math.max(now.getDate() + 2, 15)); }
    if (finStatus === 'Atrasado' && now.getDate() <= 1) finStatus = 'Pendente';
    const fee = FEES[catInfo.cat];

    athletes.push({
      id: 9000 + i,
      demo: true,
      name: `${first} ${surname}`,
      category: catInfo.cat,
      age,
      position: POSITIONS[(i * 7) % POSITIONS.length],
      status: i % 23 === 0 ? 'Inativo' : status,
      phone: `+52 55 ${String(4100 + i * 37).padStart(4, '0')} ${String(1000 + i * 113).slice(-4)}`,
      photo: `img/demo/p${pad(i)}.webp`,
      present: null,
      presenceHistory,
      ratings: { speed: rate(), passing: rate(), shooting: rate(), agility: rate(), tactics: rate(), tackling: rate() },
      evolution: 2 + Math.floor(r() * 17),
      evolutionComment: GOOD[Math.floor(r() * GOOD.length)],
      attenComment: ATTENTION[Math.floor(r() * ATTENTION.length)],
      finance: {
        responsible: `${parentFirst} ${surname}`,
        dueDate: `${pad(dueDay)}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`,
        amount: `${cur} ${fee.toFixed(2).replace('.', ',')}`,
        status: finStatus,
      },
      birthDate: iso(birth),
      height: Math.round((1.25 + (age - 8) * 0.06 + r() * 0.08) * 100) / 100,
      weight: Math.round(26 + (age - 8) * 4.5 + r() * 6),
      bodyFat: Math.round((11 + r() * 8) * 10) / 10,
    });
  }
  return athletes;
}

export function buildDemoTransactions(athletes: any[]) {
  const r = rng(77);
  const now = new Date();
  const tx: any[] = [];
  let id = 1;
  const active = athletes.filter((a) => a.status === 'Ativo');
  for (let back = 5; back >= 0; back--) {
    const m = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const lastDay = back === 0 ? now.getDate() : new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const day = (d: number) => br(new Date(m.getFullYear(), m.getMonth(), Math.min(d, lastDay)));
    const monthName = m.toLocaleDateString('es', { month: 'long' });
    // Ingresos: cuotas por categoría (creciendo de a poco)
    const growth = 0.82 + (5 - back) * 0.035;
    for (const c of CATEGORIES) {
      const count = active.filter((a) => a.category === c.cat).length;
      const paidShare = back === 0 ? 0.78 : 0.9 + r() * 0.08;
      const value = Math.round(count * FEES[c.cat] * growth * paidShare);
      tx.push({ id: id++, demo: true, desc: `Cuotas ${c.cat} (${monthName})`, date: day(5 + Math.floor(r() * 6)), amount: value, type: 'in' });
    }
    if (back % 2 === 0) tx.push({ id: id++, demo: true, desc: 'Venta de uniformes y kits', date: day(18), amount: 180 + Math.round(r() * 140), type: 'in' });
    if (back === 3) tx.push({ id: id++, demo: true, desc: 'Inscripciones Copa de Verano', date: day(22), amount: 480, type: 'in' });
    // Gastos fijos y variables
    tx.push({ id: id++, demo: true, desc: 'Alquiler de la cancha', date: day(3), amount: -520, type: 'out' });
    tx.push({ id: id++, demo: true, desc: 'Ayudante técnico y preparador físico', date: day(5), amount: -440, type: 'out' });
    tx.push({ id: id++, demo: true, desc: 'Material deportivo (balones, conos, pecheras)', date: day(12), amount: -(50 + Math.round(r() * 90)), type: 'out' });
    tx.push({ id: id++, demo: true, desc: 'Agua, luz y mantenimiento', date: day(15), amount: -(60 + Math.round(r() * 40)), type: 'out' });
    if (back % 2 === 1) tx.push({ id: id++, demo: true, desc: 'Arbitraje e inscripción a torneos', date: day(20), amount: -(80 + Math.round(r() * 80)), type: 'out' });
    if (back === 2) tx.push({ id: id++, demo: true, desc: 'Compra de uniformes (proveedor)', date: day(8), amount: -360, type: 'out' });
  }
  return tx.sort((a, b) => {
    const pa = a.date.split('/').reverse().join('');
    const pb = b.date.split('/').reverse().join('');
    return pb.localeCompare(pa);
  });
}

export function buildDemoEvents() {
  const now = new Date();
  const plan: [number, string, string, string, string][] = [
    [-9, 'Rondo y Posesión del Balón', '16:00', 'Sub-11', 'blue'],
    [-7, 'Definición de Media Distancia', '18:00', 'Sub-15', 'rose'],
    [-5, 'Circuito Físico con Balón', '17:00', 'Sub-17', 'amber'],
    [-4, 'Juegos Lúdicos de Coordinación', '15:00', 'Sub-9', 'emerald'],
    [-2, 'Salida de Balón con Volante', '16:30', 'Sub-13', 'indigo'],
    [-1, 'Entrenamiento de Arqueros', '17:30', 'Sub-15', 'amber'],
    [0, 'Entrenamiento Técnico: Pase y Control', '16:00', 'Sub-11', 'emerald'],
    [0, 'Transición Ofensiva Rápida', '18:30', 'Sub-15', 'blue'],
    [1, 'Presión Tras Pérdida (5 segundos)', '17:00', 'Sub-17', 'rose'],
    [1, 'Gambeta y 1v1 en Pasillo', '15:30', 'Sub-9', 'emerald'],
    [2, 'Basculación Defensiva', '16:30', 'Sub-13', 'indigo'],
    [3, 'Partido de práctica contra escuelita vecina', '09:00', 'Sub-15', 'amber'],
    [4, 'Pelota Parada: Córners', '18:00', 'Sub-17', 'blue'],
    [6, 'Evaluación Física Mensual', '16:00', 'Sub-13', 'rose'],
    [8, 'Festival Sub-9 (interno)', '09:30', 'Sub-9', 'emerald'],
    [10, 'Entrenamiento Táctico 1-4-3-3', '17:00', 'Sub-17', 'indigo'],
    [13, 'Copa Regional — 1ª fecha', '08:30', 'Sub-15', 'amber'],
  ];
  return plan.map(([off, title, time, category, color], i) => {
    const d = new Date(now);
    d.setDate(now.getDate() + off);
    return { id: `demo-ev-${i}`, demo: true, dateStr: iso(d), title, time, category, color };
  });
}

export function buildDemoLeads() {
  const now = new Date();
  const ago = (n: number) => { const d = new Date(now); d.setDate(now.getDate() - n); return br(d); };
  const L = (id: number, name: string, stage: string, notes: string, source: string, days: number) => ({
    id: `demo-l${id}`, demo: true, name, phone: `+52 55 ${3200 + id * 41} ${String(5000 + id * 97).slice(-4)}`, stage, notes, source, dateAdded: ago(days),
  });
  return [
    L(1, 'Álvaro Suárez (papá de Thiago)', 'interessado', 'Quiere grupo de lunes y miércoles. Thiago tiene 9 años y juega de lateral.', 'Anuncio en Instagram', 1),
    L(2, 'Renata Medina', 'interessado', 'Hijo de 11 años. Pidió precios y horarios de la Sub-11.', 'Recomendación', 2),
    L(3, 'Pablo Hernández', 'interessado', 'Vio el volante en la panadería. Quiere clase de prueba el sábado.', 'Volante en el Barrio', 2),
    L(4, 'Julieta Prado', 'interessado', 'Hija de 10 años quiere empezar en el fútbol. Preguntó por grupo femenino.', 'Anuncio en Facebook', 3),
    L(5, 'Gustavo Santos', 'negociacao', 'Hizo la clase de prueba y le gustó mucho. Conversando sobre plan trimestral.', 'Volante en el Barrio', 5),
    L(6, 'Enrique Álvarez', 'negociacao', 'Mandó los documentos por WhatsApp. Solo falta el pago de la inscripción.', 'Google Maps', 6),
    L(7, 'Marcela Rojas', 'negociacao', 'Dos hermanos (Sub-9 y Sub-13). Pidió descuento por hermanos.', 'Recomendación', 7),
    L(8, 'Arturo Olivares', 'matriculado', 'Inscripción hecha. Agregado a la Sub-15.', 'Anuncio en Facebook', 9),
    L(9, 'David Fernández', 'matriculado', 'Inscripción anual. Kit de uniforme entregado.', 'Anuncio en Instagram', 12),
    L(10, 'Sabrina Torres', 'matriculado', 'Su hija entró a la Sub-11. Pagó por transferencia.', 'Recomendación', 14),
  ];
}

export function buildDemoComms() {
  const now = new Date();
  const stamp = (daysAgo: number, h: string) => {
    const d = new Date(now); d.setDate(now.getDate() - daysAgo);
    return `${br(d)}, ${h}`;
  };
  return [
    { id: 'demo-c1', demo: true, title: 'Partido de práctica este sábado', target: 'Categoría Sub-15', channel: 'WhatsApp', time: stamp(1, '19:42'), status: 'Enviado', sender: 'Director / Entrenador', content: '¡Hola, familias! Este sábado tenemos partido de práctica de la Sub-15 a las 9 h. Llegada 8:30 con uniforme completo y botella de agua.' },
    { id: 'demo-c2', demo: true, title: 'Aviso de lluvia y cancelación', target: 'Todos los Papás', channel: 'WhatsApp', time: stamp(4, '14:05'), status: 'Enviado', sender: 'Director / Entrenador', content: 'Queridas familias: por las fuertes lluvias y por seguridad, los entrenamientos de hoy quedan cancelados. Los recuperamos la próxima semana.' },
    { id: 'demo-c3', demo: true, title: 'Evaluación física del mes', target: 'Todos los Papás', channel: 'WhatsApp', time: stamp(9, '10:20'), status: 'Enviado', sender: 'Director / Entrenador', content: 'La próxima semana haremos la evaluación física mensual. Los informes individuales se enviarán en PDF.' },
  ];
}

/** Guarda el ambiente de prueba completo en el navegador (se llama en el login de invitado). */
export function seedDemoData() {
  if (typeof window === 'undefined') return;
  try {
    const athletes = buildDemoAthletes();
    const athletesJson = JSON.stringify(athletes);
    // Clave del invitado + claves generales que el app lee para los atletas
    localStorage.setItem(`drillforge_crm_athletes_v2_user_${DEMO_UID}`, athletesJson);
    localStorage.setItem('drillforge_crm_athletes_v2', athletesJson);
    localStorage.setItem('drillforge_crm_athletes_permanent_vault_v1', athletesJson);
    localStorage.setItem(`trainer_finance_transactions_user_${DEMO_UID}`, JSON.stringify(buildDemoTransactions(athletes)));
    localStorage.setItem(`trainer_calendar_events_user_${DEMO_UID}`, JSON.stringify(buildDemoEvents()));
    localStorage.setItem('drillforge_leads_v1', JSON.stringify(buildDemoLeads()));
    localStorage.setItem('drillforge_comms_history', JSON.stringify(buildDemoComms()));
    localStorage.setItem('futbolpro_demo_seeded', '1');
  } catch (e) {
    console.error('Error al preparar el ambiente de prueba', e);
  }
}

/** Quita los registros de prueba (para que nunca aparezcan en una cuenta real). */
export function stripDemo<T>(list: T[]): T[] {
  return Array.isArray(list) ? list.filter((x: any) => !x || !x.demo) : list;
}
