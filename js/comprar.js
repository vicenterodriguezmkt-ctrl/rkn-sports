// Página de compra: el comprador elige sus números con el enlace de un papá (/c/<código>)
import { rpc } from './api.js';
import { el, $, vaciar, dinero, num, fecha, faltan, linkWhatsApp, aviso, avisoError, hoja, ocupado, textoError } from './ui.js';
import { tema, aplicarTema } from './temas.js';

const codigo = (location.pathname.match(/\/c\/([0-9a-z]+)/i) || [])[1] || new URLSearchParams(location.search).get('c');
const app = $('#app');
const S = { d: null, elegidos: new Set() };

async function cargar() {
  S.d = await rpc('public_raffle', { p_code: codigo });
  const libres = new Set(S.d.available);
  for (const n of [...S.elegidos]) if (!libres.has(n)) S.elegidos.delete(n);
}

function pintar() {
  const { raffle, club, seller, available, sold } = S.d;
  const t = tema(raffle.discipline);
  const quedan = available.length;
  const cerrada = raffle.status !== 'active';
  vaciar(app,
    el('header', { class: 'v-cabecera' },
      el('div', { class: 'v-club' },
        club.logo_url ? el('img', { src: club.logo_url, alt: '', class: 'v-logo' }) : el('span', { class: 'v-logo v-logo-icono' }, t.icono),
        el('div', {}, el('p', { class: 'v-club-nombre' }, club.name), el('p', { class: 'v-hola' }, `Compras con ${seller.name}`))),
      el('h1', { class: 'v-rifa' }, raffle.name),
      raffle.image_url ? el('img', { src: raffle.image_url, alt: raffle.prize || raffle.name, class: 'v-imagen' }) : null,
      el('dl', { class: 'v-datos' },
        raffle.prize ? [el('dt', {}, 'Premio'), el('dd', {}, raffle.prize)] : null,
        el('dt', {}, 'Boleto'), el('dd', {}, dinero(raffle.ticket_price)),
        el('dt', {}, 'Sorteo'), el('dd', {}, fecha(raffle.draw_at), raffle.draw_at && !cerrada ? el('span', { class: 'v-faltan' }, ` · ${faltan(raffle.draw_at)}`) : null),
        raffle.draw_method ? [el('dt', {}, 'Cómo'), el('dd', {}, raffle.draw_method)] : null),
      raffle.description ? el('p', { class: 'v-descripcion' }, raffle.description) : null),
    cerrada
      ? el('p', { class: 'banda banda-alerta' }, raffle.status === 'closed'
          ? `Esta rifa ya se cerró.${raffle.winning_number != null ? ' Número ganador: ' + num(raffle.winning_number, raffle.total_tickets) + '.' : ''}`
          : 'Esta rifa todavía no está disponible para comprar.')
      : [
        el('section', { class: 'marcador marcador-compra' },
          el('div', { class: 'marcador-tablero' },
            el('div', { class: 'marcador-cifra' }, el('span', { class: 'marcador-grande' }, quedan), el('span', { class: 'marcador-de' }, quedan === 1 ? 'número disponible' : 'números disponibles')),
            el('div', { class: 'marcador-lado' }, el('span', { class: 'marcador-pct' }, `${Math.floor((sold * 100) / raffle.total_tickets)}%`), el('span', { class: 'marcador-etq' }, 'vendido')))),
        el('h2', { class: 'sub' }, 'Elige tus números'),
        el('p', { class: 'ayuda' }, `Toca los números que quieres (hasta 10). Te los apartamos ${raffle.reserve_hours} horas mientras pagas a ${seller.name}.`),
        available.length
          ? el('div', { class: 'tablero' }, available.map((n) => {
              const sel = S.elegidos.has(n);
              return el('button', { class: `n ${sel ? 'n-carrito' : 'n-libre'}`, 'aria-pressed': sel,
                'aria-label': `Número ${num(n, raffle.total_tickets)}${sel ? ', elegido' : ''}`,
                onclick: () => {
                  if (sel) S.elegidos.delete(n);
                  else if (S.elegidos.size >= 10) { aviso('Puedes elegir hasta 10 números por reserva.', 'error'); return; }
                  else S.elegidos.add(n);
                  pintar();
                } }, num(n, raffle.total_tickets));
            }))
          : el('p', { class: 'vacio' }, `${seller.name} ya no tiene números disponibles. Pídele otro enlace del equipo.`),
        barra(),
      ]);
}

function barra() {
  const nums = [...S.elegidos].sort((a, b) => a - b);
  if (!nums.length) return null;
  const { raffle } = S.d;
  return el('div', { class: 'carrito' },
    el('div', { class: 'carrito-info' },
      el('p', { class: 'carrito-nums' }, nums.map((n) => num(n, raffle.total_tickets)).join(', ')),
      el('p', { class: 'carrito-total' }, `${nums.length} ${nums.length === 1 ? 'número' : 'números'} · ${dinero(nums.length * raffle.ticket_price)}`)),
    el('button', { class: 'btn btn-grande', onclick: () => formulario(nums) }, 'Apartar'));
}

function formulario(nums) {
  const { raffle, seller } = S.d;
  const nombre = el('input', { id: 'c-nombre', autocomplete: 'name', required: true, placeholder: 'Tu nombre y apellido' });
  const tel = el('input', { id: 'c-tel', type: 'tel', inputmode: 'tel', autocomplete: 'tel', required: true, placeholder: '10 dígitos' });
  const acepto = el('input', { type: 'checkbox', id: 'c-acepto', required: true });
  const btn = el('button', { class: 'btn btn-grande', type: 'submit' }, `Apartar ${nums.length === 1 ? 'mi número' : 'mis números'}`);
  const form = el('form', { class: 'form', onsubmit: async (ev) => {
    ev.preventDefault();
    if (tel.value.replace(/\D/g, '').length < 10) { tel.focus(); aviso('Escribe tu teléfono a 10 dígitos.', 'error'); return; }
    ocupado(btn, true, 'Apartando…');
    try {
      const r = await rpc('public_reserve', { p_code: codigo, p_numbers: nums, p_name: nombre.value.trim(), p_phone: tel.value });
      if (!r.ok) {
        cerrar(); await cargar(); pintar();
        aviso(`Alguien acaba de tomar: ${r.numbers.map((n) => num(n, raffle.total_tickets)).join(', ')}. Elige otros.`, 'error');
        return;
      }
      cerrar(); S.elegidos.clear(); await cargar(); pintar();
      listo(r, nombre.value.trim());
    } catch (e) { ocupado(btn, false); avisoError(e); }
  } },
    el('p', { class: 'form-resumen' }, 'Números: ', el('strong', {}, nums.map((n) => num(n, raffle.total_tickets)).join(', ')), ` · ${dinero(nums.length * raffle.ticket_price)}`),
    el('label', { for: 'c-nombre' }, 'Tu nombre'), nombre,
    el('label', { for: 'c-tel' }, 'Tu teléfono (WhatsApp)'), tel,
    el('label', { class: 'check' }, acepto, ' Acepto que el club use mis datos solo para esta rifa (', el('a', { href: '/privacidad.html', target: '_blank' }, 'aviso de privacidad'), ').'),
    el('p', { class: 'ayuda' }, `Tus números quedan apartados ${raffle.reserve_hours} horas. Se confirman cuando ${seller.name} reciba tu pago.`),
    btn);
  const cerrar = hoja(form, { titulo: 'Tus datos' });
}

function listo(r, nombre) {
  const { raffle, seller, club } = S.d;
  const nums = r.numbers.map((n) => num(n, raffle.total_tickets)).join(', ');
  const vence = new Date(r.expires_at).toLocaleString('es-MX', { weekday: 'long', hour: 'numeric', minute: '2-digit' });
  const msg = `Hola ${seller.name}, soy ${nombre}. Aparté los números ${nums} de la rifa "${raffle.name}" de ${club.name}. Total: ${dinero(r.amount)}. ¿Cómo te pago?`;
  hoja(el('div', { class: 'venta-lista' },
    el('p', { class: 'venta-check', 'aria-hidden': 'true' }, '✓'),
    el('p', { class: 'venta-titulo' }, '¡Números apartados!'),
    el('p', { class: 'cierre-num' }, nums),
    el('p', {}, `Total: ${dinero(r.amount)}. Paga a ${seller.name} antes del ${vence} para confirmar tus números; si no, se liberan.`),
    seller.has_phone
      ? el('a', { class: 'btn btn-whatsapp btn-grande', href: linkWhatsApp(r.seller_phone, msg), target: '_blank', rel: 'noopener' }, `Avisar a ${seller.name} por WhatsApp`)
      : el('p', { class: 'banda banda-info' }, `${seller.name} se pondrá en contacto contigo para el pago.`),
    el('p', { class: 'ayuda' }, 'Toma captura de esta pantalla como comprobante de tu apartado.')),
  { titulo: '¡Listo!' });
}

async function iniciar() {
  if (!codigo) {
    vaciar(app, el('div', { class: 'pantalla-msg' }, el('h1', {}, 'Enlace incompleto'), el('p', {}, 'Abre el enlace completo que te compartieron.')));
    return;
  }
  try {
    await cargar();
    aplicarTema(S.d.raffle.discipline);
    document.title = `${S.d.raffle.name} · ${S.d.club.name}`;
    pintar();
    setInterval(() => { if (!document.hidden && !document.querySelector('.hoja')) cargar().then(pintar).catch(() => {}); }, 15000);
  } catch (e) {
    vaciar(app, el('div', { class: 'pantalla-msg' }, el('h1', {}, 'No encontramos esta rifa'), el('p', {}, textoError(e))));
  }
}
iniciar();
