// Vista del papá vendedor: entra con su enlace personal (/v/<token>)
import { sb, rpc, q } from './api.js';
import {
  el, $, vaciar, dinero, num, fecha, faltan, haceCuanto, linkWhatsApp, aviso, avisoError,
  hoja, confeti, ocupado, textoError, copiar, confirmar,
} from './ui.js';
import { INSIGNIAS, PRIORIDAD, tema, insignia, aplicarTema } from './temas.js';

const token = (location.pathname.match(/\/v\/([0-9a-f-]{36})/i) || [])[1]
  || new URLSearchParams(location.search).get('t');

const S = {
  ctx: null,          // seller_context
  tickets: new Map(), // número -> fila
  offset: 0,          // diferencia reloj servidor - reloj local
  vista: 'vender',
  filtro: 'mio',
  ventas: null,
};

const app = $('#app');
const ahora = () => Date.now() + S.offset;

// ---------- Carga de datos ----------
async function cargar() {
  const ctx = await rpc('seller_context', { p_token: token });
  S.offset = new Date(ctx.server_time).getTime() - Date.now();
  const primeraVez = !S.ctx;
  S.ctx = ctx;
  if (primeraVez) {
    aplicarTema(ctx.raffle.discipline);
    document.title = `${ctx.raffle.name} · RKN Sports`;
    if (ctx.raffle.sale_mode === 'free' || ctx.me.block_start == null) S.filtro = 'todos';
  }
  const filas = await q(sb.from('tickets')
    .select('number,status,held_by,hold_until,seller_id')
    .eq('raffle_id', ctx.raffle.id).order('number'));
  S.tickets = new Map(filas.map((t) => [t.number, t]));
  revisarMetasNuevas();
}

let pendiente;
function refrescarPronto() {
  clearTimeout(pendiente);
  pendiente = setTimeout(() => cargar().then(pintar).catch(() => {}), 400);
}

function suscribir() {
  try {
    sb.channel('rifa-' + S.ctx.raffle.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tickets', filter: `raffle_id=eq.${S.ctx.raffle.id}` }, refrescarPronto)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'raffle_activity', filter: `raffle_id=eq.${S.ctx.raffle.id}` }, refrescarPronto)
      .subscribe();
  } catch (e) { console.warn('Tiempo real no disponible', e); }
  // Respaldo por si el tiempo real se desconecta
  setInterval(() => { if (!document.hidden) refrescarPronto(); }, 12000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refrescarPronto(); });
}

// ---------- Estado de cada número ----------
function estado(t) {
  const me = S.ctx.me.id;
  if (t.status === 'sold') return t.seller_id === me ? 'vendido-mio' : 'vendido';
  if (t.status === 'held' && new Date(t.hold_until).getTime() > ahora()) return t.held_by === me ? 'carrito' : 'apartado';
  if (t.status === 'reserved' && new Date(t.hold_until).getTime() > ahora()) return t.held_by === me ? 'reservado-mio' : 'apartado';
  return 'libre';
}
function enMiBloque(n) {
  const { block_start: a, block_end: b } = S.ctx.me;
  return a != null && n >= a && n <= b;
}
function puedoTomar(n) {
  return S.ctx.raffle.sale_mode !== 'blocks_exclusive' || enMiBloque(n);
}
function carrito() {
  return [...S.tickets.values()].filter((t) => estado(t) === 'carrito').map((t) => t.number).sort((a, b) => a - b);
}
function venceCarrito() {
  const ts = [...S.tickets.values()].filter((t) => estado(t) === 'carrito').map((t) => new Date(t.hold_until).getTime());
  return ts.length ? Math.min(...ts) : null;
}

// ---------- Pintar ----------
function pintar() {
  if (!S.ctx) return;
  const { raffle } = S.ctx;
  vaciar(app,
    cabecera(),
    raffle.status === 'closed' ? cierre() : null,
    avisoFecha(),
    marcador(),
    miAvance(),
    raffle.status === 'active' ? compartir() : null,
    pestanas(),
    el('main', { id: 'contenido', class: 'contenido' }, vista()),
    raffle.status === 'active' ? barraCarrito() : null,
  );
}

function cabecera() {
  const { raffle, club, me } = S.ctx;
  return el('header', { class: 'v-cabecera' },
    el('div', { class: 'v-club' },
      club.logo_url ? el('img', { src: club.logo_url, alt: '', class: 'v-logo' }) : el('span', { class: 'v-logo v-logo-icono' }, tema(raffle.discipline).icono),
      el('div', {},
        el('p', { class: 'v-club-nombre' }, club.name),
        el('p', { class: 'v-hola' }, `Hola, ${me.name}`))),
    el('h1', { class: 'v-rifa' }, raffle.name),
    raffle.image_url ? el('img', { src: raffle.image_url, alt: raffle.prize || raffle.name, class: 'v-imagen' }) : null,
    el('dl', { class: 'v-datos' },
      raffle.prize ? [el('dt', {}, 'Premio'), el('dd', {}, raffle.prize)] : null,
      el('dt', {}, 'Boleto'), el('dd', {}, dinero(raffle.ticket_price)),
      el('dt', {}, 'Sorteo'), el('dd', {}, fecha(raffle.draw_at), raffle.draw_at && raffle.status === 'active' ? el('span', { class: 'v-faltan' }, ` · ${faltan(raffle.draw_at)}`) : null)),
    raffle.description ? el('p', { class: 'v-descripcion' }, raffle.description) : null,
  );
}

function avisoFecha() {
  const a = S.ctx.activity.find((x) => x.kind === 'date_changed');
  if (!a || Date.now() - new Date(a.created_at) > 7 * 86400000) return null;
  return el('p', { class: 'banda banda-info' }, `La fecha del sorteo cambió: ahora es el ${fecha(a.data.new)}.`);
}

function cierre() {
  const { raffle, activity } = S.ctx;
  const c = activity.find((x) => x.kind === 'raffle_closed');
  const mvp = (c?.data?.mvp || []).map((m) => m.name).join(' y ');
  const ins = insignia(raffle.discipline, 'mvp');
  return el('section', { class: 'banda banda-cierre' },
    el('p', { class: 'cierre-titulo' }, 'Rifa cerrada'),
    raffle.winning_number != null ? el('p', {}, 'Número ganador: ', el('strong', { class: 'cierre-num' }, num(raffle.winning_number, raffle.total_tickets))) : null,
    mvp ? el('p', {}, `${ins.icono} ${ins.nombre}: ${mvp}`) : null);
}

function marcador() {
  const { raffle, totals } = S.ctx;
  const total = raffle.total_tickets, vend = totals.sold, faltanN = total - vend;
  const pct = Math.floor((vend * 100) / total);
  const metas = tema(raffle.discipline).metas;
  const lograda = [100, 75, 50].find((p) => pct >= p);
  const siguiente = [50, 75, 100].find((p) => pct < p);
  const paraSiguiente = siguiente ? Math.ceil((total * siguiente) / 100) - vend : 0;
  let frase;
  if (vend === 0) frase = '¡A vender! El marcador está en ceros.';
  else if (lograda === 100) frase = metas[100];
  else {
    frase = lograda ? metas[lograda] + ' ' : '';
    frase += siguiente === 100
      ? (faltanN === 1 ? '¡Falta solo 1 boleto para vender todo!' : `Faltan solo ${faltanN} boletos para vender todo.`)
      : (paraSiguiente === 1 ? `Falta 1 boleto para llegar al ${siguiente}%.` : `Faltan ${paraSiguiente} boletos para llegar al ${siguiente}%.`);
  }
  return el('section', { class: 'marcador', 'aria-label': 'Avance del equipo' },
    el('div', { class: 'marcador-tablero' },
      el('div', { class: 'marcador-cifra' },
        el('span', { class: 'marcador-grande' }, vend),
        el('span', { class: 'marcador-de' }, `de ${total}`)),
      el('div', { class: 'marcador-lado' },
        el('span', { class: 'marcador-pct' }, `${pct}%`),
        el('span', { class: 'marcador-etq' }, 'vendido'))),
    el('div', { class: 'barra barra-equipo', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': total, 'aria-valuenow': vend },
      el('span', { style: { width: pct + '%' } }),
      [50, 75].map((p) => el('i', { class: 'barra-hito' + (pct >= p ? ' logrado' : ''), style: { left: p + '%' } }))),
    el('p', { class: 'marcador-frase' }, frase));
}

function miAvance() {
  const { me, raffle } = S.ctx;
  const meta = me.goal;
  const pct = meta ? Math.min(100, Math.floor((me.sold * 100) / meta)) : null;
  const bloque = me.block_start != null && raffle.sale_mode !== 'free'
    ? `Tus números: ${num(me.block_start, raffle.total_tickets)} al ${num(me.block_end, raffle.total_tickets)}` : null;
  const ultimas = [...me.badges].reverse().slice(0, 4).map((b) => insignia(raffle.discipline, b.badge));
  return el('section', { class: 'avance' },
    el('div', { class: 'avance-fila' },
      el('p', { class: 'avance-cifra' }, el('strong', {}, me.sold), meta ? ` de ${meta}` : '', ' vendidos'),
      el('p', { class: 'avance-cobro' }, `${me.paid} cobrados`)),
    meta ? el('div', { class: 'barra barra-mia' }, el('span', { style: { width: pct + '%' } })) : null,
    bloque ? el('p', { class: 'avance-bloque' }, bloque) : null,
    ultimas.length ? el('ul', { class: 'avance-insignias', 'aria-label': 'Tus últimas insignias' },
      ultimas.map((i) => el('li', { title: i.nombre }, el('span', { 'aria-hidden': 'true' }, i.icono), i.nombre))) : null);
}

function linkCompra() {
  return `${location.origin}/c/${S.ctx.me.public_code}`;
}

function numerosParaCompartir() {
  return [...S.tickets.values()].filter((t) => estado(t) === 'libre' && puedoTomar(t.number)).map((t) => t.number);
}

function mensajeCompartir() {
  const { raffle, club } = S.ctx;
  const t = tema(raffle.discipline);
  const libres = numerosParaCompartir();
  const T = raffle.total_tickets;
  const lista = libres.slice(0, 40).map((n) => num(n, T)).join(', ') + (libres.length > 40 ? ` y ${libres.length - 40} más` : '');
  return `${t.icono} ¡Apoya a ${club.name}!\n` +
    `Rifa: ${raffle.name}${raffle.prize ? ` · Premio: ${raffle.prize}` : ''}\n` +
    `Boleto: ${dinero(raffle.ticket_price)} · Sorteo: ${fecha(raffle.draw_at, false)}\n\n` +
    (libres.length ? `Números disponibles: ${lista}\n\n` : '') +
    `Elige el tuyo aquí y te lo aparto: ${linkCompra()}`;
}

async function compartirDisponibles() {
  const texto = mensajeCompartir();
  if (navigator.share) {
    try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  window.open(linkWhatsApp('', texto), '_blank', 'noopener');
}

function compartir() {
  const { raffle } = S.ctx;
  const libres = numerosParaCompartir().length;
  return el('section', { class: 'compartir' },
    el('button', { class: 'btn btn-whatsapp btn-grande btn-compartir', disabled: !libres, onclick: compartirDisponibles },
      el('span', { 'aria-hidden': 'true' }, '📣'), libres ? ' Compartir boletos disponibles' : ' Ya no tienes boletos disponibles'),
    el('p', { class: 'ayuda' }, libres
      ? `Envía tus ${libres} ${libres === 1 ? 'número disponible' : 'números disponibles'} con tu enlace de compra. Quien lo abra elige y le quedan apartados ${raffle.reserve_hours} h a tu nombre hasta que te pague.`
      : '¡Vendiste o apartaste todos tus números!'),
    el('button', { class: 'btn-texto', onclick: () => copiar(linkCompra()) }, 'Copiar solo el enlace'));
}

function pestanas() {
  const pend = S.ctx.me.pending || 0;
  const items = [['vender', 'Vender'], ['ventas', 'Mis ventas'], ['ranking', '¿Cómo vamos?'], ['logros', 'Logros']];
  return el('nav', { class: 'pestanas', 'aria-label': 'Secciones' },
    items.map(([id, txt]) => el('button', {
      class: 'pestana' + (S.vista === id ? ' activa' : ''), 'aria-current': S.vista === id ? 'page' : null,
      onclick: () => { S.vista = id; if (id === 'ventas') S.ventas = null; pintar(); },
    }, txt, id === 'ventas' && pend ? el('span', { class: 'globo', 'aria-label': `${pend} por confirmar` }, pend) : null)));
}

function vista() {
  if (S.vista === 'ventas') return misVentas();
  if (S.vista === 'ranking') return ranking();
  if (S.vista === 'logros') return logros();
  return tablero();
}

// ---------- Tablero ----------
function tablero() {
  const { raffle, me } = S.ctx;
  const conBloque = raffle.sale_mode !== 'free' && me.block_start != null;
  let lista = [...S.tickets.values()];
  if (S.filtro === 'mio' && conBloque) lista = lista.filter((t) => enMiBloque(t.number));
  if (S.filtro === 'libres') lista = lista.filter((t) => ['libre', 'carrito'].includes(estado(t)) && puedoTomar(t.number));

  const filtros = [conBloque && ['mio', 'Mis números'], ['todos', 'Todos'], ['libres', 'Disponibles']].filter(Boolean);
  return el('div', {},
    raffle.status === 'pending_payment' ? el('p', { class: 'banda banda-info' }, 'La rifa todavía no está activa. Podrás vender en cuanto el club la active.') : null,
    el('div', { class: 'filtros', role: 'group', 'aria-label': 'Filtrar números' },
      filtros.map(([id, txt]) => el('button', { class: 'chip' + (S.filtro === id ? ' activo' : ''), 'aria-pressed': S.filtro === id, onclick: () => { S.filtro = id; pintar(); } }, txt))),
    el('ul', { class: 'leyenda' },
      el('li', {}, el('i', { class: 'n-libre' }), 'Disponible'),
      el('li', {}, el('i', { class: 'n-carrito' }), 'En tu venta'),
      el('li', {}, el('i', { class: 'n-reservado-mio' }), 'Te lo apartaron'),
      el('li', {}, el('i', { class: 'n-apartado' }), 'Apartado'),
      el('li', {}, el('i', { class: 'n-vendido' }), 'Vendido')),
    lista.length
      ? el('div', { class: 'tablero', role: 'grid', 'aria-label': 'Números de la rifa' }, lista.map(celda))
      : el('p', { class: 'vacio' }, S.filtro === 'libres' ? 'Ya no hay números disponibles para ti.' : 'No hay números para mostrar.'));
}

function celda(t) {
  const { raffle } = S.ctx;
  const e = estado(t);
  const bloqueado = !puedoTomar(t.number) && e === 'libre';
  const activo = raffle.status === 'active' && (e === 'libre' || e === 'carrito') && !bloqueado;
  const etiquetas = { libre: 'disponible', carrito: 'en tu venta', apartado: 'apartado', vendido: 'vendido', 'vendido-mio': 'vendido por ti', 'reservado-mio': 'apartado por un comprador con tu enlace' };
  return el('button', {
    class: `n n-${e}${bloqueado ? ' n-ajeno' : ''}`,
    disabled: !activo,
    'aria-label': `Número ${num(t.number, raffle.total_tickets)}, ${bloqueado ? 'de otro bloque' : etiquetas[e]}`,
    onclick: (ev) => tocar(t.number, ev.currentTarget),
  }, num(t.number, raffle.total_tickets));
}

let ocupadoTablero = false;
async function tocar(n, boton) {
  if (ocupadoTablero) return;
  ocupadoTablero = true;
  boton.classList.add('n-pensando');
  try {
    const t = S.tickets.get(n);
    if (estado(t) === 'carrito') {
      await rpc('seller_release', { p_token: token, p_numbers: [n] });
    } else {
      const r = await rpc('seller_hold', { p_token: token, p_numbers: [n] });
      if (!r.ok) {
        const txt = num(n, S.ctx.raffle.total_tickets);
        aviso(r.reason === 'FUERA_DE_BLOQUE' ? `El ${txt} no está en tu bloque.` : `El ${txt} lo acaba de tomar otro papá.`, 'error');
      }
    }
    await cargar();
  } catch (e) { avisoError(e); await cargar().catch(() => {}); }
  ocupadoTablero = false;
  pintar();
}

// ---------- Barra del carrito ----------
let relojCarrito;
function barraCarrito() {
  const nums = carrito();
  clearInterval(relojCarrito);
  if (!nums.length) return null;
  const total = nums.length * S.ctx.raffle.ticket_price;
  const reloj = el('span', { class: 'carrito-reloj', 'aria-live': 'off' });
  const tic = () => {
    const ms = venceCarrito() - ahora();
    if (ms <= 0) { clearInterval(relojCarrito); aviso('Se venció el apartado. Los números se liberaron.', 'error'); cargar().then(pintar); return; }
    const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
    reloj.textContent = `${m}:${String(s).padStart(2, '0')}`;
    reloj.classList.toggle('urgente', ms < 60000);
  };
  tic();
  relojCarrito = setInterval(tic, 1000);
  return el('div', { class: 'carrito' },
    el('div', { class: 'carrito-info' },
      el('p', { class: 'carrito-nums' }, nums.map((n) => num(n, S.ctx.raffle.total_tickets)).join(', ')),
      el('p', { class: 'carrito-total' }, `${nums.length} ${nums.length === 1 ? 'número' : 'números'} · ${dinero(total)} · `, reloj)),
    el('button', { class: 'btn btn-grande', onclick: () => formularioVenta(nums) }, 'Continuar'));
}

// ---------- Formulario de venta ----------
function formularioVenta(nums) {
  const { raffle } = S.ctx;
  let elegido = null;
  const nombre = el('input', { id: 'f-nombre', autocomplete: 'off', required: true, placeholder: 'Ej. Laura Gómez' });
  const tel = el('input', { id: 'f-tel', type: 'tel', inputmode: 'tel', autocomplete: 'off', placeholder: '10 dígitos' });
  const pagado = el('input', { id: 'f-pagado', type: 'checkbox' });
  const sugerencias = el('ul', { class: 'sugerencias', role: 'listbox' });
  const elegidoTxt = el('p', { class: 'elegido', hidden: true });
  let tBusca;
  const buscar = () => {
    clearTimeout(tBusca);
    elegido = null; elegidoTxt.hidden = true;
    const qv = nombre.value.trim().length >= 2 ? nombre.value : tel.value;
    if (qv.trim().length < 2) { vaciar(sugerencias); return; }
    tBusca = setTimeout(async () => {
      try {
        const r = await rpc('seller_search_buyers', { p_token: token, p_query: qv });
        vaciar(sugerencias, r.map((b) => el('li', {},
          el('button', { type: 'button', class: 'sugerencia', onclick: () => {
            elegido = b; nombre.value = b.name; tel.value = b.phone || '';
            vaciar(sugerencias); elegidoTxt.hidden = false;
            elegidoTxt.textContent = 'Comprador frecuente: se usarán sus datos guardados.';
          } }, b.name, b.phone ? el('span', {}, ` · ${b.phone}`) : ''))));
      } catch { /* sin sugerencias */ }
    }, 300);
  };
  nombre.addEventListener('input', buscar);
  tel.addEventListener('input', buscar);

  const btn = el('button', { class: 'btn btn-grande', type: 'submit' }, `Registrar venta · ${dinero(nums.length * raffle.ticket_price)}`);
  const form = el('form', { class: 'form', onsubmit: async (ev) => {
    ev.preventDefault();
    if (!nombre.value.trim()) { nombre.focus(); aviso('Escribe el nombre del comprador.', 'error'); return; }
    ocupado(btn, true, 'Registrando…');
    try {
      const r = await rpc('seller_confirm_sale', {
        p_token: token, p_numbers: nums, p_buyer_name: nombre.value.trim(),
        p_buyer_phone: tel.value.trim() || null, p_buyer_id: elegido?.id || null, p_paid: pagado.checked,
      });
      if (!r.ok) {
        aviso(`Ya no están disponibles: ${r.numbers.map((n) => num(n, raffle.total_tickets)).join(', ')}. Quítalos y vuelve a intentar.`, 'error');
        ocupado(btn, false); cerrar(); await cargar(); pintar(); return;
      }
      cerrar();
      marcarVisto(); await cargar(); pintar();
      ventaLista(r, pagado.checked);
    } catch (e) { ocupado(btn, false); avisoError(e); }
  } },
    el('p', { class: 'form-resumen' }, 'Números: ', el('strong', {}, nums.map((n) => num(n, raffle.total_tickets)).join(', '))),
    el('label', { for: 'f-nombre' }, 'Nombre del comprador'), nombre, sugerencias, elegidoTxt,
    el('label', { for: 'f-tel' }, 'Teléfono (opcional, para enviarle su comprobante)'), tel,
    el('label', { class: 'check' }, pagado, ' Ya me pagó (efectivo o transferencia)'),
    btn,
    el('button', { type: 'button', class: 'btn btn-sec', onclick: async () => {
      cerrar();
      try { await rpc('seller_release', { p_token: token }); await cargar(); pintar(); aviso('Números liberados.'); } catch (e) { avisoError(e); }
    } }, 'Cancelar y liberar números'));
  const cerrar = hoja(form, { titulo: 'Datos del comprador' });
}

function textoComprobante(nombre, nums, monto, pagado) {
  const { raffle, club } = S.ctx;
  const t = tema(raffle.discipline);
  return `¡Gracias, ${nombre}! ${t.icono}\n` +
    `Tus números para la rifa "${raffle.name}" de ${club.name} son: ${nums.map((n) => num(n, raffle.total_tickets)).join(', ')}.\n` +
    `Total: ${dinero(monto)} (${pagado ? 'pagado' : 'pendiente de pago'}).\n` +
    (raffle.prize ? `Premio: ${raffle.prize}.\n` : '') +
    `Sorteo: ${fecha(raffle.draw_at)}.\n¡Mucha suerte!`;
}

function ventaLista(r, pagado) {
  const msg = textoComprobante(r.buyer.name, r.numbers, r.amount, pagado);
  const cerrar = hoja(el('div', { class: 'venta-lista' },
    el('p', { class: 'venta-check', 'aria-hidden': 'true' }, '✓'),
    el('p', { class: 'venta-titulo' }, 'Venta registrada'),
    el('p', {}, `${r.buyer.name} · ${r.numbers.map((n) => num(n, S.ctx.raffle.total_tickets)).join(', ')} · ${dinero(r.amount)}`),
    el('a', { class: 'btn btn-whatsapp btn-grande', href: linkWhatsApp(r.buyer.phone, msg), target: '_blank', rel: 'noopener' }, 'Enviar comprobante por WhatsApp'),
    el('button', { class: 'btn btn-sec', onclick: () => cerrar() }, 'Seguir vendiendo')),
  { titulo: '¡Listo!', alCerrar: () => celebrar(r.new_badges || [], r.milestones || []) });
}

// ---------- Celebraciones ----------
function celebrar(nuevas, metas) {
  const d = S.ctx.raffle.discipline;
  const orden = [...nuevas].sort((a, b) => PRIORIDAD.indexOf(a) - PRIORIDAD.indexOf(b));
  const pasos = [];
  if (orden.length) pasos.push(() => {
    const principal = insignia(d, orden[0]);
    const otras = orden.slice(1).map((id) => insignia(d, id));
    return el('div', { class: 'celebra' },
      el('p', { class: 'celebra-icono', 'aria-hidden': 'true' }, principal.icono),
      el('p', { class: 'celebra-nombre' }, principal.nombre),
      el('p', { class: 'celebra-msg' }, principal.mensaje),
      otras.length ? el('p', { class: 'celebra-otras' }, 'También ganaste: ', otras.map((o) => `${o.icono} ${o.nombre}`).join(', ')) : null,
      el('a', { class: 'btn btn-whatsapp', target: '_blank', rel: 'noopener',
        href: linkWhatsApp('', `${principal.icono} ¡Gané la insignia "${principal.nombre}" en la rifa "${S.ctx.raffle.name}"! ¿Ya compraste tu boleto?`) }, 'Presumir en WhatsApp'));
  });
  const maxMeta = Math.max(0, ...metas);
  if (maxMeta) pasos.push(() => el('div', { class: 'celebra' },
    el('p', { class: 'celebra-icono', 'aria-hidden': 'true' }, tema(d).icono),
    el('p', { class: 'celebra-nombre' }, `¡${maxMeta}% del equipo!`),
    el('p', { class: 'celebra-msg' }, tema(d).metas[maxMeta])));
  const siguiente = () => {
    const p = pasos.shift();
    if (!p) return;
    confeti(['#FFC233', '#ffffff', tema(d).color]);
    hoja(p(), { titulo: '¡Felicidades!', alCerrar: siguiente });
  };
  siguiente();
}

// Tras una venta propia, la celebración ya muestra la meta: no repetirla como aviso
function marcarVisto() {
  if (S.ctx) localStorage.setItem('rkn-visto-' + S.ctx.raffle.id, String(Date.now() + S.offset + 1000));
}

// Metas de equipo logradas mientras el papá no estaba en la página
function revisarMetasNuevas() {
  const clave = 'rkn-visto-' + S.ctx.raffle.id;
  const visto = Number(localStorage.getItem(clave) || 0);
  const metas = S.ctx.activity.filter((a) => a.kind === 'team_milestone' && new Date(a.created_at).getTime() > visto);
  const ultima = S.ctx.activity[0];
  if (ultima) localStorage.setItem(clave, String(new Date(ultima.created_at).getTime()));
  if (visto && metas.length) {
    const p = Math.max(...metas.map((m) => m.data.pct));
    aviso(`${tema(S.ctx.raffle.discipline).icono} ${tema(S.ctx.raffle.discipline).metas[p]}`, 'exito');
  }
}

// ---------- Mis ventas ----------
function misVentas() {
  const cont = el('div', { class: 'ventas' });
  if (!S.ventas) {
    cont.append(el('p', { class: 'vacio' }, 'Cargando tus ventas…'));
    Promise.all([rpc('seller_my_sales', { p_token: token }), rpc('seller_pending', { p_token: token })])
      .then(([v, p]) => { S.ventas = v; S.pendientes = p; if (S.vista === 'ventas') pintar(); }).catch(avisoError);
    return cont;
  }
  const { raffle } = S.ctx;
  const T = raffle.total_tickets;
  if (S.pendientes?.length) {
    cont.append(el('h2', { class: 'sub' }, `Por confirmar (${S.pendientes.length})`),
      el('p', { class: 'ayuda' }, 'Personas que apartaron números con tu enlace. Confirma cuando te paguen, o recházala si no la reconoces.'));
    for (const p of S.pendientes) {
      const nums = p.numbers.map((n) => num(n, T)).join(', ');
      const horas = Math.max(0, Math.round((new Date(p.expires_at).getTime() - ahora()) / 3600000));
      cont.append(el('article', { class: 'venta venta-pendiente' },
        el('div', { class: 'venta-cabeza' }, el('p', { class: 'venta-comprador' }, p.buyer_name, p.buyer_phone ? el('small', {}, ` · ${p.buyer_phone}`) : ''), el('p', { class: 'venta-monto' }, dinero(p.amount))),
        el('ul', { class: 'venta-nums' }, p.numbers.map((n) => el('li', { class: 'pendiente' }, num(n, T)))),
        el('p', { class: 'venta-estado' }, horas ? `Se libera en ${horas} h si no se confirma` : 'Se libera en menos de una hora'),
        el('div', { class: 'fila-botones' },
          el('button', { class: 'btn btn-chico', onclick: async (ev) => {
            ocupado(ev.currentTarget, true);
            try {
              const r = await rpc('seller_confirm_reservation', { p_token: token, p_sale_id: p.id, p_paid: true });
              S.ventas = null; marcarVisto(); await cargar(); pintar();
              ventaLista(r, true);
            } catch (e) { ocupado(ev.currentTarget, false); avisoError(e); }
          } }, 'Ya me pagó: confirmar'),
          el('a', { class: 'btn btn-whatsapp btn-chico', target: '_blank', rel: 'noopener',
            href: linkWhatsApp(p.buyer_phone, `Hola ${p.buyer_name}, soy ${S.ctx.me.name}. Vi que apartaste los números ${nums} de la rifa "${raffle.name}" (${dinero(p.amount)}). Te comparto cómo pagarme: `) }, 'Escribirle'),
          el('button', { class: 'btn btn-sec btn-chico', onclick: async () => {
            if (!(await confirmar(`¿Rechazar el apartado de ${p.buyer_name}? Los números ${nums} quedarán libres.`, { si: 'Rechazar', peligro: true }))) return;
            try { await rpc('seller_reject_reservation', { p_token: token, p_sale_id: p.id }); S.ventas = null; await cargar(); pintar(); aviso('Apartado rechazado.'); } catch (e) { avisoError(e); }
          } }, 'Rechazar'))));
    }
    cont.append(el('h2', { class: 'sub' }, 'Ventas confirmadas'));
  }
  if (!S.ventas.length) { cont.append(el('p', { class: 'vacio' }, 'Aún no tienes ventas confirmadas. Elige números en la pestaña Vender o comparte tu enlace para compradores.')); return cont; }
  const porCobrar = S.ventas.reduce((s, v) => s + v.tickets.filter((t) => !t.paid).length, 0) * raffle.ticket_price;
  const cobrado = S.ventas.reduce((s, v) => s + v.tickets.filter((t) => t.paid).length, 0) * raffle.ticket_price;
  cont.append(el('p', { class: 'ventas-resumen' }, `Cobrado: ${dinero(cobrado)} · Por cobrar: ${dinero(porCobrar)}`));
  for (const v of S.ventas) {
    const todos = v.tickets.every((t) => t.paid);
    const nums = v.tickets.map((t) => t.number);
    cont.append(el('article', { class: 'venta' },
      el('div', { class: 'venta-cabeza' },
        el('p', { class: 'venta-comprador' }, v.buyer_name),
        el('p', { class: 'venta-monto' }, dinero(v.amount))),
      el('ul', { class: 'venta-nums' }, v.tickets.map((t) => el('li', { class: t.paid ? 'pagado' : 'pendiente' }, num(t.number, T)))),
      el('p', { class: 'venta-estado' }, todos ? 'Pagada' : 'Pendiente de pago', v.source === 'buyer_link' ? ' · por tu enlace' : '', ` · ${haceCuanto(v.created_at)}`),
      el('div', { class: 'fila-botones' },
        el('button', { class: 'btn btn-sec btn-chico', onclick: async (ev) => {
          ocupado(ev.currentTarget, true);
          try {
            const r = await rpc('seller_mark_paid', { p_token: token, p_sale_id: v.id, p_paid: !todos });
            S.ventas = null; await cargar(); pintar();
            if (r.new_badges?.length) celebrar(r.new_badges, []);
          } catch (e) { avisoError(e); }
        } }, todos ? 'Marcar pendiente' : 'Marcar pagada'),
        el('a', { class: 'btn btn-whatsapp btn-chico', target: '_blank', rel: 'noopener',
          href: linkWhatsApp(v.buyer_phone, textoComprobante(v.buyer_name, nums, v.amount, todos)) }, 'Comprobante'))));
  }
  return cont;
}

// ---------- Equipo: ritmo de ventas de cada papá ----------
function ritmo(p, pctEquipo, promedio) {
  if (p.goal && p.sold >= p.goal) return ['completo', '¡Completó!'];
  if (!p.sold) return ['cero', 'Aún sin ventas'];
  if (p.goal) {
    const pct = p.sold / p.goal;
    if (pct >= pctEquipo + 0.1) return ['adelante', 'Va adelante'];
    if (pct <= pctEquipo - 0.1) return ['acelerar', 'Puede acelerar'];
    return ['ritmo', 'Al ritmo del equipo'];
  }
  if (p.sold >= promedio * 1.25) return ['adelante', 'Va adelante'];
  if (p.sold <= promedio * 0.75) return ['acelerar', 'Puede acelerar'];
  return ['ritmo', 'Al ritmo del equipo'];
}

function ranking() {
  const { leaderboard, me, raffle, totals } = S.ctx;
  const t = tema(raffle.discipline);
  const total = raffle.total_tickets;
  const pctEquipo = totals.sold / total;
  const n = leaderboard.length || 1;
  const promedio = totals.sold / n;
  const conMeta = leaderboard.some((p) => p.goal);
  const orden = [...leaderboard].sort((a, b) =>
    (conMeta ? (b.goal ? b.sold / b.goal : 0) - (a.goal ? a.sold / a.goal : 0) : 0) || b.sold - a.sold
    || (a.first_at || '9').localeCompare(b.first_at || '9'));
  const completaron = leaderboard.filter((p) => p.goal && p.sold >= p.goal).length;
  const sinVentas = leaderboard.filter((p) => !p.sold).length;

  // Mi lugar y a quién puedo alcanzar
  const pos = orden.findIndex((p) => p.id === me.id);
  const yo = orden[pos];
  let miLugar = null;
  if (yo) {
    if (pos === 0 && yo.sold > 0) miLugar = `¡Vas en primer lugar! ${t.icono}`;
    else {
      const arriba = [...orden.slice(0, pos)].reverse().find((p) => p.sold > yo.sold);
      const dif = arriba ? arriba.sold - yo.sold + 1 : 0;
      miLugar = `Vas en el lugar ${pos + 1} de ${orden.length}.`
        + (arriba ? ` Con ${dif} ${dif === 1 ? 'boleto' : 'boletos'} más pasas a ${arriba.name}.` : '');
    }
  }

  return el('div', { class: 'equipo' },
    el('section', { class: 'equipo-resumen' },
      el('div', {}, el('strong', {}, `${Math.floor(pctEquipo * 100)}%`), el('span', {}, 'de la meta del equipo')),
      el('div', {}, el('strong', {}, `${total - totals.sold}`), el('span', {}, 'boletos por vender')),
      conMeta ? el('div', {}, el('strong', {}, `${completaron} de ${leaderboard.length}`), el('span', {}, 'papás completaron'))
              : el('div', {}, el('strong', {}, promedio.toFixed(1)), el('span', {}, 'boletos por papá'))),
    miLugar ? el('p', { class: 'banda banda-info' }, miLugar) : null,
    sinVentas && sinVentas < leaderboard.length ? el('p', { class: 'ayuda' }, `${sinVentas} ${sinVentas === 1 ? 'papá todavía no vende' : 'papás todavía no venden'}. ¡Entre todos se llega a la meta!`) : null,
    el('ol', { class: 'ranking' }, orden.map((p, i) => {
      const [clase, etiqueta] = ritmo(p, pctEquipo, promedio);
      const pct = p.goal ? Math.min(100, Math.round((p.sold * 100) / p.goal)) : (promedio ? Math.min(100, Math.round((p.sold * 50) / promedio)) : 0);
      return el('li', { class: 'rank' + (p.id === me.id ? ' rank-yo' : '') + (i === 0 && p.sold > 0 ? ' rank-lider' : '') },
        el('span', { class: 'rank-pos' }, i === 0 && p.sold > 0 ? '🏆' : i + 1),
        el('div', { class: 'rank-cuerpo' },
          el('div', { class: 'rank-fila' },
            el('span', { class: 'rank-nombre' }, p.id === me.id ? `${p.name} (tú)` : p.name),
            el('span', { class: `ritmo ritmo-${clase}` }, etiqueta)),
          el('div', { class: 'barra barra-rank' }, el('span', { style: { width: pct + '%' } }))),
        el('span', { class: 'rank-vendidos' }, p.sold, p.goal ? el('small', {}, `/${p.goal}`) : null));
    })));
}

// ---------- Logros ----------
function logros() {
  const { me, raffle, activity } = S.ctx;
  const ganadas = new Map(me.badges.map((b) => [b.badge, b.at]));
  const aplica = INSIGNIAS.filter((i) => (!i.requiereMeta || me.goal) && (!i.soloModo || i.soloModo === raffle.sale_mode));
  return el('div', {},
    el('h2', { class: 'sub' }, 'Tus insignias'),
    el('ul', { class: 'insignias' }, aplica.map((i) => {
      const d = insignia(raffle.discipline, i.id), at = ganadas.get(i.id);
      return el('li', { class: 'insignia' + (at ? ' ganada' : '') },
        el('span', { class: 'insignia-icono', 'aria-hidden': 'true' }, d.icono),
        el('span', { class: 'insignia-nombre' }, d.nombre),
        el('span', { class: 'insignia-como' }, at ? `Ganada ${haceCuanto(at)}` : i.como));
    })),
    el('h2', { class: 'sub' }, 'Muro del equipo'),
    activity.length ? el('ul', { class: 'muro' }, activity.map((a) => el('li', {}, el('span', {}, textoActividad(a)), el('time', {}, haceCuanto(a.created_at)))))
      : el('p', { class: 'vacio' }, 'Aquí aparecerán las ventas y los logros del equipo.'));
}

export function textoActividad(a) {
  const d = S.ctx?.raffle.discipline;
  const t = tema(d);
  switch (a.kind) {
    case 'sale': return `${a.data.seller} vendió ${a.data.count} ${a.data.count === 1 ? 'boleto' : 'boletos'}`;
    case 'badge': { const i = insignia(d, a.data.badge); return `${i.icono} ${a.data.seller} ganó ${i.nombre}`; }
    case 'team_milestone': return `${t.icono} ${t.metas[a.data.pct]}`;
    case 'date_changed': return `Nueva fecha del sorteo: ${fecha(a.data.new)}`;
    case 'raffle_closed': return 'La rifa se cerró';
    default: return a.kind;
  }
}

// ---------- Inicio ----------
async function iniciar() {
  if (!token) {
    vaciar(app, el('div', { class: 'pantalla-msg' }, el('h1', {}, 'Enlace incompleto'), el('p', {}, 'Abre el enlace completo que te envió el administrador del club.')));
    return;
  }
  try {
    await cargar();
    pintar();
    suscribir();
  } catch (e) {
    vaciar(app, el('div', { class: 'pantalla-msg' }, el('h1', {}, 'No pudimos abrir tu rifa'), el('p', {}, textoError(e)),
      el('button', { class: 'btn', onclick: () => location.reload() }, 'Intentar de nuevo')));
  }
}
iniciar();
