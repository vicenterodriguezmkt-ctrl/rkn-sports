// Utilidades de interfaz. Todo el texto se inserta con textContent (sin HTML) por seguridad.

export function el(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

export const $ = (s, r = document) => r.querySelector(s);

export function vaciar(nodo, ...kids) {
  nodo.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));
  return nodo;
}

export function dinero(n) {
  const v = Number(n || 0);
  return new Intl.NumberFormat('es-MX', {
    style: 'currency', currency: 'MXN', minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2,
  }).format(v);
}

export function num(n, total) {
  return String(n).padStart(String(total || n).length, '0');
}

export function fecha(iso, conHora = true) {
  if (!iso) return 'Por definir';
  const d = new Date(iso);
  return d.toLocaleString('es-MX', {
    weekday: 'long', day: 'numeric', month: 'long',
    ...(conHora ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

export function fechaCorta(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
}

export function haceCuanto(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return fechaCorta(iso);
}

export function faltan(iso) {
  if (!iso) return '';
  const dias = Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);
  if (dias > 1) return `Faltan ${dias} días`;
  if (dias === 1) return 'Es mañana';
  if (dias === 0) return 'Es hoy';
  return 'Ya pasó la fecha';
}

// Para <input type="datetime-local">
export function aInputFecha(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function telefonoWA(tel) {
  const d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  return d.length === 10 ? '52' + d : d;
}

export function linkWhatsApp(tel, texto) {
  const t = telefonoWA(tel);
  return `https://wa.me/${t}?text=${encodeURIComponent(texto)}`;
}

let toastTimer;
export function aviso(msg, tipo = 'info') {
  let t = document.getElementById('aviso');
  if (!t) {
    t = el('div', { id: 'aviso', role: 'status', 'aria-live': 'polite' });
    document.body.append(t);
  }
  t.className = `aviso aviso-${tipo} visible`;
  t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('visible'), 3800);
}

const ERRORES = {
  ENLACE_INVALIDO: 'Este enlace ya no es válido. Pide uno nuevo al administrador del club.',
  RIFA_NO_ACTIVA: 'La rifa no está activa en este momento.',
  SIN_NUMEROS: 'Elige al menos un número.',
  SIN_BLOQUE: 'Todavía no tienes números asignados. Pídele al administrador que te asigne tu bloque.',
  MAXIMO_50_APARTADOS: 'Puedes apartar hasta 50 números a la vez. Termina esta venta primero.',
  FALTA_NOMBRE_COMPRADOR: 'Escribe el nombre del comprador.',
  SIN_PERMISO: 'No tienes permiso para hacer esto.',
  NECESITA_SESION: 'Inicia sesión para continuar.',
  INVITACION_INVALIDA: 'La invitación ya se usó o venció. Pide una nueva.',
  LA_RIFA_YA_FUE_ACTIVADA: 'Esta rifa ya fue activada.',
  CLUB_NO_ACTIVO: 'Tu club está en revisión o suspendido. Contacta a RKN Sports.',
  LA_RIFA_NO_ESTA_ACTIVA: 'La rifa no está activa.',
  LA_RIFA_NO_ESTA_PENDIENTE_DE_PAGO: 'La rifa no está pendiente de pago.',
  ESTADO_NO_PERMITIDO: 'Ese estado no está permitido.',
  TELEFONO_INVALIDO: 'Escribe tu teléfono a 10 dígitos.',
  MAXIMO_10_POR_RESERVA: 'Puedes apartar hasta 10 números a la vez.',
  DEMASIADAS_RESERVAS: 'Ya tienes 2 apartados pendientes con este teléfono. Paga alguno antes de apartar más.',
  VENDEDOR_CON_MUCHAS_RESERVAS: 'Este papá tiene muchos números apartados pendientes. Inténtalo más tarde o pide otro enlace.',
  RESERVA_NO_DISPONIBLE: 'Ese apartado ya no está disponible.',
  RESERVA_VENCIDA: 'El apartado venció y los números se liberaron.',
  SOLO_EL_DUENO: 'Solo el dueño del club puede hacer esto.',
  NO_ES_ADMINISTRADOR: 'Esa persona ya no es administrador del club.',
  NO_SE_PUEDE_QUITAR_AL_DUENO: 'No se puede quitar al dueño. Primero debe pasar la propiedad a otro administrador.',
  EL_DUENO_DEBE_PASAR_LA_PROPIEDAD: 'Como dueño, primero debes hacer dueño a otro administrador.',
};

export function textoError(e) {
  const m = String(e?.message || e || '');
  for (const [k, v] of Object.entries(ERRORES)) if (m.includes(k)) return v;
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
  return m || 'Ocurrió un error. Inténtalo de nuevo.';
}

export function avisoError(e) {
  console.error(e);
  aviso(textoError(e), 'error');
}

// Hoja inferior (en celular) / ventana centrada (en pantalla grande)
export function hoja(contenido, { titulo, alCerrar } = {}) {
  const anterior = document.activeElement;
  const cerrar = () => {
    fondo.remove();
    document.removeEventListener('keydown', esc);
    anterior?.focus?.();
    alCerrar?.();
  };
  const esc = (ev) => { if (ev.key === 'Escape') cerrar(); };
  const panel = el('div', { class: 'hoja', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo || '' },
    el('div', { class: 'hoja-cabeza' },
      titulo ? el('h2', {}, titulo) : el('span'),
      el('button', { class: 'btn-icono', 'aria-label': 'Cerrar', onclick: cerrar }, '✕')),
    contenido);
  const fondo = el('div', { class: 'hoja-fondo', onclick: (ev) => { if (ev.target === fondo) cerrar(); } }, panel);
  document.body.append(fondo);
  document.addEventListener('keydown', esc);
  setTimeout(() => panel.querySelector('input,button.btn,select,textarea')?.focus(), 50);
  return cerrar;
}

export function confirmar(texto, { si = 'Sí', no = 'Cancelar', peligro = false } = {}) {
  return new Promise((res) => {
    let ok = false;
    const cerrar = hoja(el('div', {},
      el('p', { class: 'hoja-texto' }, texto),
      el('div', { class: 'fila-botones' },
        el('button', { class: 'btn btn-sec', onclick: () => cerrar() }, no),
        el('button', { class: `btn ${peligro ? 'btn-peligro' : ''}`, onclick: () => { ok = true; cerrar(); } }, si))),
      { alCerrar: () => res(ok) });
  });
}

export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); aviso('Copiado'); }
  catch { prompt('Copia este texto:', texto); }
}

export function ocupado(btn, si, texto) {
  if (!btn) return;
  if (si) { btn.dataset.txt = btn.textContent; btn.disabled = true; btn.textContent = texto || 'Un momento…'; }
  else { btn.disabled = false; if (btn.dataset.txt) btn.textContent = btn.dataset.txt; }
}

// Confeti corto; se omite si la persona prefiere menos movimiento
export function confeti(colores = ['#FFC233', '#ffffff', '#C8102E']) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = el('canvas', { class: 'confeti', 'aria-hidden': 'true' });
  document.body.append(c);
  const ctx = c.getContext('2d');
  const W = (c.width = innerWidth), H = (c.height = innerHeight);
  const piezas = Array.from({ length: 140 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * 80, y: H * 0.35,
    vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 4,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.35,
    w: 6 + Math.random() * 7, h: 3 + Math.random() * 5,
    col: colores[Math.floor(Math.random() * colores.length)],
  }));
  let t0 = performance.now();
  (function cuadro(t) {
    const dt = Math.min(2, (t - t0) / 16); t0 = t;
    ctx.clearRect(0, 0, W, H);
    for (const p of piezas) {
      p.vy += 0.35 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.vx *= 0.99;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.col;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (piezas.some((p) => p.y < H + 20)) requestAnimationFrame(cuadro); else c.remove();
  })(t0);
}
