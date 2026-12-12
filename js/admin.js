// Panel de administradores (clubes) y de RKN Sports (super administrador)
import { sb, rpc, q, subirImagen } from './api.js';
import {
  el, $, vaciar, dinero, num, fecha, fechaCorta, faltan, haceCuanto, aInputFecha, linkWhatsApp,
  aviso, avisoError, hoja, confirmar, copiar, ocupado, textoError,
} from './ui.js';
import { DISCIPLINAS, tema, insignia, aplicarTema } from './temas.js';
import { PAGO_RIFA } from './config.js';

const app = $('#app');
const S = { sesion: null, esRKN: false, clubes: [], novedadesRKN: 0 };
const CLAVE_VISTO = 'rkn-panel-visto';
const ultimaVisitaRKN = () => Number(localStorage.getItem(CLAVE_VISTO) || 0);

// Si Google o Supabase rechazan el acceso, el motivo llega en la dirección: lo guardamos para mostrarlo
const paramsAcceso = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));
let errorAcceso = paramsAcceso.get('error_description') || paramsAcceso.get('error') || null;

const ESTADOS_RIFA = {
  draft: 'Borrador', pending_payment: 'Pendiente de pago', active: 'Activa',
  closed: 'Cerrada', suspended: 'Suspendida', cancelled: 'Cancelada',
};
const ESTADOS_CLUB = { pending: 'En revisión', active: 'Activo', suspended: 'Suspendido' };
const MODOS = {
  blocks_exclusive: ['Bloques exclusivos', 'Cada papá tiene su rango y solo vende esos números.'],
  blocks_open: ['Bloques con venta abierta', 'Cada papá tiene su rango, pero puede vender cualquier número disponible.'],
  free: ['Venta libre', 'Sin rangos: cualquier papá vende los números que quiera del total.'],
};

const ir = (ruta) => { location.hash = ruta; };
const linkVendedor = (token) => `${location.origin}/v/${token}`;
const linkCompra = (code) => `${location.origin}/c/${code}`;

// ---------- Estructura ----------
function marco(...contenido) {
  const usuario = S.sesion?.user;
  return [
    el('header', { class: 'a-barra' },
      el('a', { class: 'a-marca', href: '#/' }, el('span', { class: 'a-marca-rkn' }, 'RKN'), ' Sports'),
      usuario ? el('div', { class: 'a-usuario' },
        S.esRKN ? el('a', { class: 'btn btn-sec btn-chico', href: '#/rkn' }, 'Panel RKN',
          S.novedadesRKN ? el('span', { class: 'globo', 'aria-label': `${S.novedadesRKN} novedades` }, S.novedadesRKN) : null) : null,
        el('button', { class: 'btn-texto', onclick: async () => { await sb.auth.signOut(); location.hash = '#/'; location.reload(); } }, 'Salir')) : null),
    el('main', { class: 'a-main' }, contenido),
  ];
}

function cargando() { vaciar(app, marco(el('p', { class: 'vacio' }, 'Cargando…'))); }

function pantallaError(e) {
  vaciar(app, marco(el('div', { class: 'pantalla-msg' }, el('h1', {}, 'Algo salió mal'), el('p', {}, textoError(e)),
    el('a', { class: 'btn', href: '#/' }, 'Volver al inicio'))));
}

// ---------- Acceso ----------
function vistaAcceso() {
  aplicarTema('beisbol');
  const entrar = (provider) => sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + '/' } })
    .then(({ error }) => { if (error) avisoError(error); });
  const invitacion = localStorage.getItem('rkn-invitacion');
  vaciar(app, el('div', { class: 'acceso' },
    el('div', { class: 'acceso-tablero', 'aria-hidden': 'true' },
      Array.from({ length: 24 }, (_, i) => el('span', { class: [2, 5, 9, 10, 14, 17, 21].includes(i) ? 'vendido' : '' }, num(i + 1, 99)))),
    el('div', { class: 'acceso-texto' },
      el('p', { class: 'a-marca a-marca-grande' }, el('span', { class: 'a-marca-rkn' }, 'RKN'), ' Sports'),
      el('h1', {}, 'Rifas para tu equipo, vendidas entre todos los papás.'),
      el('p', {}, 'Reparte los números, vende desde el celular sin repetir boletos y sigue el avance del equipo en tiempo real.'),
      invitacion ? el('p', { class: 'banda banda-info' }, 'Te invitaron a administrar un club. Entra para aceptar la invitación.') : null,
      errorAcceso ? el('p', { class: 'banda banda-alerta' }, `No se pudo iniciar sesión. Motivo: ${errorAcceso}`) : null,
      el('div', { class: 'acceso-botones' },
        el('button', { class: 'btn btn-grande btn-google', onclick: () => entrar('google') }, 'Entrar con Google'),
        el('button', { class: 'btn btn-grande btn-facebook', onclick: () => entrar('facebook') }, 'Entrar con Facebook')),
      el('p', { class: 'nota' }, '¿Eres papá vendedor? No necesitas cuenta: usa el enlace personal que te envió tu club.'))));
}

// ---------- Inicio: mis clubes ----------
async function cargarClubes() {
  const uid = S.sesion.user.id;
  const miembros = await q(sb.from('club_members').select('club_id,role').eq('user_id', uid));
  const ids = miembros.map((m) => m.club_id);
  S.clubes = ids.length ? await q(sb.from('clubs').select('*').in('id', ids).order('created_at')) : [];
  const pa = await q(sb.from('platform_admins').select('user_id').eq('user_id', uid));
  S.esRKN = pa.length > 0;
  if (S.esRKN) {
    const visto = ultimaVisitaRKN();
    const [todos, pend] = await Promise.all([
      q(sb.from('clubs').select('id,created_at')),
      q(sb.from('raffles').select('id').eq('status', 'pending_payment')),
    ]);
    S.novedadesRKN = todos.filter((c) => new Date(c.created_at).getTime() > visto).length + pend.length;
  }
}

async function vistaInicio() {
  const inv = localStorage.getItem('rkn-invitacion');
  if (inv) {
    localStorage.removeItem('rkn-invitacion');
    try { const club = await rpc('accept_club_invite', { p_token: inv }); aviso('¡Listo! Ya eres administrador del club.', 'exito'); ir(`#/club/${club}`); return; }
    catch (e) { avisoError(e); }
  }
  await cargarClubes();
  if (!S.clubes.length && !S.esRKN) return vistaRegistroClub(true);
  if (S.clubes.length === 1 && !S.esRKN) return ir(`#/club/${S.clubes[0].id}`);
  aplicarTema('general');
  vaciar(app, marco(
    el('h1', {}, 'Tus clubes'),
    S.clubes.length ? el('ul', { class: 'tarjetas' }, S.clubes.map((c) => el('li', {},
      el('a', { class: 'tarjeta', href: `#/club/${c.id}` },
        c.logo_url ? el('img', { src: c.logo_url, alt: '', class: 'tarjeta-logo' }) : el('span', { class: 'tarjeta-logo' }, tema(c.discipline).icono),
        el('span', {}, el('strong', {}, c.name), el('small', {}, [tema(c.discipline).nombre, c.city].filter(Boolean).join(' · ')))))))
      : el('p', { class: 'vacio' }, 'Todavía no administras ningún club.'),
    el('a', { class: 'btn btn-sec', href: '#/club-nuevo' }, 'Registrar un club')));
}

// ---------- Registro / edición de club ----------
function campo(etiqueta, input, ayuda) {
  const id = input.id || ('c-' + Math.random().toString(36).slice(2, 8));
  input.id = id;
  return el('div', { class: 'campo' }, el('label', { for: id }, etiqueta), input, ayuda ? el('p', { class: 'ayuda' }, ayuda) : null);
}

function selectorDisciplina(valor) {
  return el('select', {}, Object.entries(DISCIPLINAS).map(([k, d]) => el('option', { value: k, selected: k === valor }, `${d.icono} ${d.nombre}`)));
}

function vistaRegistroClub(primera, club) {
  aplicarTema(club?.discipline || 'beisbol');
  const nombre = el('input', { required: true, value: club?.name || '', placeholder: 'Ej. Tigres Infantil' });
  const disc = selectorDisciplina(club?.discipline || 'beisbol');
  disc.addEventListener('change', () => aplicarTema(disc.value));
  const liga = el('input', { value: club?.league || '', placeholder: 'Opcional' });
  const ciudad = el('input', { value: club?.city || '' });
  const contacto = el('input', { value: club?.contact_name || S.sesion.user.user_metadata?.full_name || '' });
  const tel = el('input', { type: 'tel', value: club?.contact_phone || '' });
  const logo = el('input', { type: 'file', accept: 'image/*' });
  const acepto = club ? null : el('input', { type: 'checkbox', required: true, id: 'acepto' });
  const btn = el('button', { class: 'btn btn-grande', type: 'submit' }, club ? 'Guardar cambios' : 'Registrar club');
  const form = el('form', { class: 'form', onsubmit: async (ev) => {
    ev.preventDefault();
    ocupado(btn, true, 'Guardando…');
    try {
      let logoUrl = club?.logo_url || null;
      if (logo.files[0]) logoUrl = await subirImagen(logo.files[0], 'logos');
      if (club) {
        await q(sb.from('clubs').update({ name: nombre.value.trim(), discipline: disc.value, league: liga.value || null,
          city: ciudad.value || null, contact_name: contacto.value || null, contact_phone: tel.value || null, logo_url: logoUrl }).eq('id', club.id));
        aviso('Club actualizado.', 'exito'); ir(`#/club/${club.id}`);
      } else {
        const id = await rpc('create_club', { p_name: nombre.value.trim(), p_discipline: disc.value, p_league: liga.value || null,
          p_city: ciudad.value || null, p_contact_name: contacto.value || null, p_contact_phone: tel.value || null, p_logo_url: logoUrl });
        aviso('¡Club registrado!', 'exito'); ir(`#/club/${id}`);
      }
    } catch (e) { ocupado(btn, false); avisoError(e); }
  } },
    campo('Nombre del club o equipo', nombre),
    campo('Disciplina', disc, 'Define los colores y los nombres de las insignias.'),
    campo('Liga o asociación', liga),
    campo('Ciudad', ciudad),
    campo('Responsable', contacto),
    campo('Teléfono de contacto', tel),
    campo('Logotipo', logo, club?.logo_url ? 'Ya tiene logotipo. Sube otro solo si quieres cambiarlo.' : 'Opcional. Se muestra a los papás.'),
    acepto ? el('label', { class: 'check' }, acepto, ' Acepto los términos de uso y el aviso de privacidad de RKN Sports.') : null,
    btn);
  vaciar(app, marco(
    el('h1', {}, club ? 'Editar club' : primera ? 'Registra tu club' : 'Registrar otro club'),
    primera ? el('p', { class: 'intro' }, 'Solo necesitamos los datos de tu equipo. Después podrás crear tu primera rifa.') : null,
    form));
}

// ---------- Club ----------
async function vistaClub(id) {
  const club = (await q(sb.from('clubs').select('*').eq('id', id)))[0];
  if (!club) throw new Error('SIN_PERMISO');
  aplicarTema(club.discipline);
  const [rifas, admins] = await Promise.all([
    q(sb.from('raffles').select('*').eq('club_id', id).order('created_at', { ascending: false })),
    rpc('club_admins', { p_club: id }),
  ]);
  vaciar(app, marco(
    el('section', { class: 'club-cabeza' },
      club.logo_url ? el('img', { src: club.logo_url, alt: '', class: 'club-logo' }) : el('span', { class: 'club-logo' }, tema(club.discipline).icono),
      el('div', {},
        el('h1', {}, club.name),
        el('p', { class: 'club-sub' }, [tema(club.discipline).nombre, club.league, club.city].filter(Boolean).join(' · ')))),
    club.status !== 'active' ? el('p', { class: 'banda banda-alerta' },
      club.status === 'pending' ? 'Tu club está en revisión. Podrás activar rifas cuando RKN Sports lo apruebe.' : 'Tu club está suspendido. Contacta a RKN Sports.') : null,
    el('div', { class: 'fila-botones fila-izq' },
      el('a', { class: 'btn', href: `#/club/${id}/nueva` }, 'Nueva rifa'),
      el('button', { class: 'btn btn-sec', onclick: () => invitarAdmin(club) }, 'Invitar administrador'),
      el('a', { class: 'btn btn-sec', href: `#/club/${id}/editar` }, 'Editar club')),
    el('h2', { class: 'sub' }, 'Rifas'),
    rifas.length ? el('ul', { class: 'tarjetas' }, rifas.map((r) => el('li', {},
      el('a', { class: 'tarjeta tarjeta-rifa', href: `#/rifa/${r.id}` },
        r.image_url ? el('img', { src: r.image_url, alt: '', class: 'tarjeta-img' }) : null,
        el('span', {},
          el('strong', {}, r.name),
          el('small', {}, `${r.total_tickets} números · ${dinero(r.ticket_price)} · ${r.draw_at ? fechaCorta(r.draw_at) : 'sin fecha'}`)),
        el('span', { class: `estado estado-${r.status}` }, ESTADOS_RIFA[r.status])))))
      : el('div', { class: 'vacio' }, el('p', {}, 'Crea tu primera rifa: define el premio, cuántos números y el precio.'),
        el('a', { class: 'btn', href: `#/club/${id}/nueva` }, 'Crear rifa')),
    seccionAdmins(club, admins)));
}

function seccionAdmins(club, admins) {
  const yo = admins.find((a) => a.is_me);
  const soyDueno = yo?.role === 'owner';
  const puedoGestionar = soyDueno || S.esRKN;
  const dueno = admins.find((a) => a.role === 'owner');
  const accion = async (fn, args, ok, despues) => {
    try { await rpc(fn, args); aviso(ok, 'exito'); despues ? despues() : vistaClub(club.id); } catch (e) { avisoError(e); }
  };
  return el('section', { class: 'admins' },
    el('h2', { class: 'sub' }, 'Administradores'),
    el('p', { class: 'ayuda' }, soyDueno
      ? 'Como dueño del club puedes quitar administradores o pasarle la propiedad a otro.'
      : `${dueno ? dueno.name + ' es el dueño del club. ' : ''}Cualquier administrador puede invitar a más personas.`),
    el('ul', { class: 'papas' }, admins.map((a) => el('li', { class: 'papa' },
      el('div', { class: 'papa-cabeza' },
        el('p', { class: 'papa-nombre' }, a.name, a.is_me ? ' (tú)' : ''),
        el('span', { class: `estado ${a.role === 'owner' ? 'estado-active' : ''}` }, a.role === 'owner' ? 'Dueño' : 'Administrador')),
      el('p', { class: 'papa-datos' }, `${a.email || ''} · desde ${fechaCorta(a.since)}`),
      el('div', { class: 'fila-botones fila-izq' },
        puedoGestionar && a.role !== 'owner' ? [
          el('button', { class: 'btn btn-sec btn-chico', onclick: async () => {
            if (!(await confirmar(`¿Hacer dueño del club a ${a.name}? ${soyDueno ? 'Tú quedarás como administrador.' : ''}`, { si: 'Hacer dueño' }))) return;
            accion('transfer_club_ownership', { p_club: club.id, p_new_owner: a.user_id }, `${a.name} ahora es el dueño del club.`);
          } }, 'Hacer dueño'),
          el('button', { class: 'btn btn-peligro btn-chico', onclick: async () => {
            if (!(await confirmar(`¿Quitar a ${a.name} como administrador? Ya no podrá entrar al club.`, { si: 'Quitar', peligro: true }))) return;
            accion('remove_club_admin', { p_club: club.id, p_user: a.user_id }, `${a.name} ya no es administrador.`);
          } }, 'Quitar')] : null,
        a.is_me && a.role !== 'owner' ? el('button', { class: 'btn btn-sec btn-chico', onclick: async () => {
          if (!(await confirmar(`¿Dejar de administrar ${club.name}? Para volver necesitarás una nueva invitación.`, { si: 'Dejar de administrar', peligro: true }))) return;
          accion('leave_club', { p_club: club.id }, `Ya no administras ${club.name}.`, () => ir('#/'));
        } }, 'Dejar de administrar') : null,
        a.is_me && a.role === 'owner' && admins.length === 1 ? el('p', { class: 'ayuda' }, 'Invita a otro papá como administrador para que te ayude con las rifas.') : null)))),
    el('button', { class: 'btn btn-sec', onclick: () => invitarAdmin(club) }, 'Invitar administrador'));
}

async function invitarAdmin(club) {
  try {
    const inv = (await q(sb.from('club_invites').insert({ club_id: club.id }).select()))[0];
    const link = `${location.origin}/#/invitacion/${inv.token}`;
    const msg = `Te invito a administrar las rifas de ${club.name} en RKN Sports. Entra con tu cuenta de Google o Facebook: ${link}`;
    hoja(el('div', { class: 'form' },
      el('p', {}, 'Comparte este enlace con la persona que quieres sumar. Vence en 7 días y solo se puede usar una vez.'),
      el('input', { readonly: true, value: link, onclick: (e) => e.target.select() }),
      el('div', { class: 'fila-botones' },
        el('button', { class: 'btn btn-sec', onclick: () => copiar(link) }, 'Copiar enlace'),
        el('a', { class: 'btn btn-whatsapp', href: linkWhatsApp('', msg), target: '_blank', rel: 'noopener' }, 'Enviar por WhatsApp'))),
    { titulo: 'Invitar administrador' });
  } catch (e) { avisoError(e); }
}

// ---------- Formulario de rifa ----------
async function vistaFormRifa(clubId, rifaId) {
  const r = rifaId ? (await q(sb.from('raffles').select('*').eq('id', rifaId)))[0] : null;
  const club = (await q(sb.from('clubs').select('*').eq('id', clubId || r.club_id)))[0];
  const borrador = !r || r.status === 'draft';
  aplicarTema(r?.discipline || club.discipline);
  const ajustes = (await q(sb.from('platform_settings').select('*')))[0] || { free_ticket_limit: 50, price_per_raffle: 149 };

  const nombre = el('input', { required: true, value: r?.name || '', placeholder: 'Ej. Rifa Navideña 2026' });
  const premio = el('input', { value: r?.prize || '', placeholder: 'Ej. Pantalla de 55 pulgadas' });
  const desc = el('textarea', { rows: 3, placeholder: 'Para qué se usará lo recaudado, reglas, etc.' }, r?.description || '');
  const imagen = el('input', { type: 'file', accept: 'image/*' });
  const disc = selectorDisciplina(r?.discipline || club.discipline);
  disc.addEventListener('change', () => aplicarTema(disc.value));
  const total = el('input', { type: 'number', min: 2, max: 10000, required: true, value: r?.total_tickets || 100, disabled: !borrador });
  const precio = el('input', { type: 'number', min: 0, step: '0.5', required: true, value: r?.ticket_price ?? 50, disabled: !borrador });
  const fechaIn = el('input', { type: 'datetime-local', value: aInputFecha(r?.draw_at) });
  const metodo = el('input', { value: r?.draw_method || '', placeholder: 'Ej. Últimos dígitos de la Lotería Nacional' });
  const minutos = el('input', { type: 'number', min: 1, max: 120, value: r?.hold_minutes || 10 });
  const horasReserva = el('input', { type: 'number', min: 1, max: 168, value: r?.reserve_hours || 24 });
  const meta = el('input', { type: 'number', min: 1, value: r?.default_goal || '', placeholder: 'Sin meta' });
  const modoActual = r?.sale_mode || 'blocks_exclusive';
  const radios = Object.entries(MODOS).map(([k, [t, d]]) => el('label', { class: 'opcion' },
    el('input', { type: 'radio', name: 'modo', value: k, checked: k === modoActual, disabled: !borrador }),
    el('span', {}, el('strong', {}, t), el('small', {}, d))));
  const campoMeta = campo('Meta sugerida por papá', meta, 'Solo en venta libre. Sirve para calcular las insignias de mitad y meta cumplida.');
  const precioNota = el('p', { class: 'ayuda' });
  const actualizar = () => {
    const modo = radios.map((x) => x.querySelector('input')).find((i) => i.checked)?.value;
    campoMeta.hidden = modo !== 'free';
    const n = Number(total.value || 0);
    precioNota.textContent = n <= ajustes.free_ticket_limit
      ? `Gratis: hasta ${ajustes.free_ticket_limit} números no tiene costo.`
      : `Rifa de más de ${ajustes.free_ticket_limit} números: ${dinero(ajustes.price_per_raffle)} al activarla.`;
  };
  radios.forEach((x) => x.addEventListener('change', actualizar));
  total.addEventListener('input', actualizar);
  actualizar();

  const btn = el('button', { class: 'btn btn-grande', type: 'submit' }, r ? 'Guardar cambios' : 'Crear rifa');
  const form = el('form', { class: 'form', onsubmit: async (ev) => {
    ev.preventDefault();
    ocupado(btn, true, 'Guardando…');
    try {
      const datos = {
        name: nombre.value.trim(), prize: premio.value.trim() || null, description: desc.value.trim() || null,
        discipline: disc.value, draw_at: fechaIn.value ? new Date(fechaIn.value).toISOString() : null,
        draw_method: metodo.value.trim() || null, hold_minutes: Number(minutos.value || 10),
        reserve_hours: Number(horasReserva.value || 24),
        default_goal: meta.value ? Number(meta.value) : null,
      };
      if (borrador) Object.assign(datos, {
        total_tickets: Number(total.value), ticket_price: Number(precio.value),
        sale_mode: radios.map((x) => x.querySelector('input')).find((i) => i.checked).value,
      });
      if (imagen.files[0]) datos.image_url = await subirImagen(imagen.files[0], 'rifas');
      if (r) {
        await q(sb.from('raffles').update(datos).eq('id', r.id));
        aviso(r.draw_at !== datos.draw_at && r.status === 'active' ? 'Guardado. Los papás verán la nueva fecha.' : 'Rifa actualizada.', 'exito');
        ir(`#/rifa/${r.id}`);
      } else {
        const nueva = (await q(sb.from('raffles').insert({ ...datos, club_id: club.id }).select()))[0];
        aviso('Rifa creada. Ahora agrega a los papás.', 'exito');
        ir(`#/rifa/${nueva.id}`);
      }
    } catch (e) { ocupado(btn, false); avisoError(e); }
  } },
    campo('Nombre de la rifa', nombre),
    campo('Premio', premio),
    campo('Descripción', desc),
    campo('Imagen de la rifa', imagen, r?.image_url ? 'Ya tiene imagen. Sube otra solo si quieres cambiarla.' : 'Opcional. Los papás la verán al entrar.'),
    campo('Disciplina', disc),
    el('div', { class: 'dos-columnas' },
      campo('Total de números', total, borrador ? null : 'Ya no se puede cambiar.'),
      campo('Precio por boleto', precio)),
    precioNota,
    el('div', { class: 'dos-columnas' },
      campo('Fecha y hora del sorteo', fechaIn, 'Puedes cambiarla después; los papás verán el aviso.'),
      campo('Cómo se sortea', metodo)),
    el('fieldset', { class: 'campo' }, el('legend', {}, 'Modo de venta'), radios, borrador ? null : el('p', { class: 'ayuda' }, 'Ya no se puede cambiar.')),
    campoMeta,
    el('div', { class: 'dos-columnas' },
      campo('Minutos de apartado del papá', minutos, 'Mientras el papá captura una venta.'),
      campo('Horas de apartado del comprador', horasReserva, 'Cuando alguien elige números con el enlace de compra.')),
    btn);
  vaciar(app, marco(
    el('a', { class: 'volver', href: r ? `#/rifa/${r.id}` : `#/club/${club.id}` }, '‹ Volver'),
    el('h1', {}, r ? 'Configurar rifa' : 'Nueva rifa'), form));
}

// ---------- Rifa ----------
const R = { pestana: 'papas', buscar: '' };

async function vistaRifa(id) {
  const r = (await q(sb.from('raffles').select('*').eq('id', id)))[0];
  if (!r) throw new Error('SIN_PERMISO');
  const club = (await q(sb.from('clubs').select('*').eq('id', r.club_id)))[0];
  aplicarTema(r.discipline);
  const [stats, tickets] = await Promise.all([
    rpc('raffle_seller_stats', { p_raffle: id }),
    r.status === 'draft' ? [] : q(sb.from('tickets').select('number,status,seller_id,paid,hold_until').eq('raffle_id', id).order('number')),
  ]);
  const vendidos = tickets.filter((t) => t.status === 'sold');
  const cobrados = vendidos.filter((t) => t.paid).length;
  const pct = Math.floor((vendidos.length * 100) / r.total_tickets);

  const cont = el('div', { id: 'rifa-pestana' });
  const pintarPestana = async () => {
    vaciar(cont, el('p', { class: 'vacio' }, 'Cargando…'));
    try {
      if (R.pestana === 'papas') vaciar(cont, pestanaPapas(r, club, stats));
      if (R.pestana === 'ventas') vaciar(cont, await pestanaVentas(r));
      if (R.pestana === 'numeros') vaciar(cont, await pestanaNumeros(r, tickets, stats));
      if (R.pestana === 'config') vaciar(cont, pestanaConfig(r));
    } catch (e) { avisoError(e); }
  };
  const tabs = el('nav', { class: 'pestanas' }, [['papas', 'Papás'], ['ventas', 'Ventas'], ['numeros', 'Números'], ['config', 'Ajustes']].map(([k, t]) =>
    el('button', { class: 'pestana' + (R.pestana === k ? ' activa' : ''), onclick: (ev) => {
      R.pestana = k; tabs.querySelectorAll('.pestana').forEach((b) => b.classList.remove('activa'));
      ev.currentTarget.classList.add('activa'); pintarPestana();
    } }, t)));

  vaciar(app, marco(
    el('a', { class: 'volver', href: `#/club/${club.id}` }, `‹ ${club.name}`),
    el('div', { class: 'rifa-titulo' },
      el('h1', {}, r.name),
      el('span', { class: `estado estado-${r.status}` }, ESTADOS_RIFA[r.status])),
    el('p', { class: 'club-sub' }, `${r.prize ? r.prize + ' · ' : ''}Sorteo: ${fecha(r.draw_at)}${r.draw_at && r.status === 'active' ? ' · ' + faltan(r.draw_at) : ''}`),
    bandaEstado(r, club, stats),
    r.status !== 'draft' ? el('section', { class: 'marcador marcador-admin' },
      el('div', { class: 'marcador-tablero' },
        el('div', { class: 'marcador-cifra' }, el('span', { class: 'marcador-grande' }, vendidos.length), el('span', { class: 'marcador-de' }, `de ${r.total_tickets}`)),
        el('div', { class: 'marcador-lado' }, el('span', { class: 'marcador-pct' }, `${pct}%`), el('span', { class: 'marcador-etq' }, 'vendido'))),
      el('div', { class: 'barra barra-equipo' }, el('span', { style: { width: pct + '%' } })),
      el('dl', { class: 'kpis' },
        el('div', {}, el('dt', {}, 'Cobrado'), el('dd', {}, dinero(cobrados * r.ticket_price))),
        el('div', {}, el('dt', {}, 'Por cobrar'), el('dd', {}, dinero((vendidos.length - cobrados) * r.ticket_price))),
        el('div', {}, el('dt', {}, 'Meta total'), el('dd', {}, dinero(r.total_tickets * r.ticket_price))))) : null,
    tabs, cont));
  pintarPestana();
}

function bandaEstado(r, club, stats) {
  if (r.status === 'draft') {
    const listo = stats.length > 0;
    return el('section', { class: 'banda banda-paso' },
      el('p', {}, listo ? 'Cuando tengas a los papás listos, activa la rifa para empezar a vender.' : 'Primero agrega a los papás que van a vender. Después activa la rifa.'),
      el('button', { class: 'btn', disabled: !listo, onclick: async (ev) => {
        if (r.sale_mode !== 'free' && stats.some((s) => s.block_start == null)
            && !(await confirmar('Hay papás sin rango de números asignado. ¿Activar de todos modos?'))) return;
        ocupado(ev.currentTarget, true, 'Activando…');
        try {
          const st = await rpc('activate_raffle', { p_raffle: r.id });
          aviso(st === 'active' ? '¡Rifa activa! Ya pueden vender.' : 'Rifa lista. Falta el pago para activarla.', 'exito');
          vistaRifa(r.id);
        } catch (e) { ocupado(ev.currentTarget, false); avisoError(e); }
      } }, 'Activar rifa'));
  }
  if (r.status === 'pending_payment') {
    const msg = `Hola, quiero activar la rifa "${r.name}" de ${club.name} (${r.total_tickets} números). Adjunto comprobante de pago.`;
    return el('section', { class: 'banda banda-alerta' },
      el('p', {}, el('strong', {}, `Pago pendiente: ${PAGO_RIFA.precioTexto}. `), PAGO_RIFA.instrucciones),
      PAGO_RIFA.whatsappRKN ? el('a', { class: 'btn btn-whatsapp', href: linkWhatsApp(PAGO_RIFA.whatsappRKN, msg), target: '_blank', rel: 'noopener' }, 'Enviar comprobante') : null);
  }
  if (r.status === 'closed') return el('p', { class: 'banda banda-info' },
    `Rifa cerrada ${r.closed_at ? fechaCorta(r.closed_at) : ''}.${r.winning_number != null ? ' Número ganador: ' + num(r.winning_number, r.total_tickets) + '.' : ''}`);
  if (r.status === 'suspended' || r.status === 'cancelled') return el('p', { class: 'banda banda-alerta' }, 'Esta rifa fue suspendida por RKN Sports.');
  return null;
}

// --- Pestaña Papás ---
function pestanaPapas(r, club, stats) {
  const conBloques = r.sale_mode !== 'free';
  const lista = el('ul', { class: 'papas' }, stats.map((s) => {
    const ins = (s.badges || []).map((b) => insignia(r.discipline, b).icono).join(' ');
    const msg = `Hola ${s.name}, este es tu enlace personal para vender boletos de la rifa "${r.name}" de ${club.name}. No lo compartas: ${linkVendedor(s.token)}`;
    return el('li', { class: 'papa' },
      el('div', { class: 'papa-cabeza' },
        el('p', { class: 'papa-nombre' }, s.name, s.phone ? el('small', {}, ` · ${s.phone}`) : ''),
        el('p', { class: 'papa-vendidos' }, el('strong', {}, s.sold), s.goal ? ` / ${s.goal}` : '')),
      el('p', { class: 'papa-datos' },
        conBloques ? (s.block_start != null ? `Números ${num(s.block_start, r.total_tickets)}–${num(s.block_end, r.total_tickets)}` : 'Sin rango') : 'Venta libre',
        ` · Cobrado ${dinero(s.amount_to_deliver)}`, s.pending ? ` · ${s.pending} por cobrar` : '', ins ? ` · ${ins}` : ''),
      el('div', { class: 'fila-botones fila-izq' },
        el('a', { class: 'btn btn-whatsapp btn-chico', href: linkWhatsApp(s.phone, msg), target: '_blank', rel: 'noopener' }, 'Enviar enlace'),
        el('button', { class: 'btn btn-sec btn-chico', onclick: () => copiar(linkVendedor(s.token)) }, 'Copiar enlace'),
        s.public_code ? el('button', { class: 'btn btn-sec btn-chico', title: 'Enlace que el papá comparte con compradores', onclick: () => copiar(linkCompra(s.public_code)) }, 'Enlace de compra') : null,
        el('button', { class: 'btn btn-sec btn-chico', onclick: () => editarPapa(r, s) }, 'Editar')));
  }));

  const nuevos = el('textarea', { rows: 4, placeholder: 'Un papá por renglón: Nombre, teléfono\nJuan Pérez, 998 123 4567\nPedro López, 998 765 4321' });
  const btnAgregar = el('button', { class: 'btn', type: 'submit' }, 'Agregar papás');
  const formNuevos = el('form', { class: 'form form-compacto', onsubmit: async (ev) => {
    ev.preventDefault();
    const filas = nuevos.value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const [n, ...t] = l.split(',');
      return { raffle_id: r.id, name: n.trim(), phone: t.join(',').trim() || null };
    }).filter((f) => f.name);
    if (!filas.length) { aviso('Escribe al menos un nombre.', 'error'); return; }
    ocupado(btnAgregar, true, 'Agregando…');
    try {
      await q(sb.from('sellers').insert(filas));
      if (conBloques && r.status === 'draft') await rpc('auto_assign_blocks', { p_raffle: r.id });
      aviso(`${filas.length} ${filas.length === 1 ? 'papá agregado' : 'papás agregados'}.`, 'exito');
      vistaRifa(r.id);
    } catch (e) { ocupado(btnAgregar, false); avisoError(e); }
  } }, campo('Agregar papás', nuevos, conBloques && r.status === 'draft' ? 'Los números se reparten automáticamente entre todos.' : null), btnAgregar);

  return el('div', {},
    stats.length ? lista : el('p', { class: 'vacio' }, 'Aún no hay papás en esta rifa.'),
    conBloques && stats.length ? el('button', { class: 'btn btn-sec', onclick: async () => {
      if (stats.some((s) => s.sold > 0) && !(await confirmar('Ya hay ventas. Repartir de nuevo cambia los rangos de todos. ¿Continuar?'))) return;
      try { await rpc('auto_assign_blocks', { p_raffle: r.id }); aviso('Números repartidos.', 'exito'); vistaRifa(r.id); } catch (e) { avisoError(e); }
    } }, 'Repartir números en partes iguales') : null,
    ['draft', 'active', 'pending_payment'].includes(r.status) ? formNuevos : null);
}

function editarPapa(r, s) {
  const nombre = el('input', { value: s.name, required: true });
  const tel = el('input', { type: 'tel', value: s.phone || '' });
  const ini = el('input', { type: 'number', min: 1, max: r.total_tickets, value: s.block_start ?? '' });
  const fin = el('input', { type: 'number', min: 1, max: r.total_tickets, value: s.block_end ?? '' });
  const meta = el('input', { type: 'number', min: 1, value: r.sale_mode === 'free' ? (s.goal ?? '') : '' , placeholder: 'Usar la meta de la rifa' });
  const cerrar = hoja(el('form', { class: 'form', onsubmit: async (ev) => {
    ev.preventDefault();
    const datos = { name: nombre.value.trim(), phone: tel.value.trim() || null };
    if (r.sale_mode !== 'free') {
      datos.block_start = ini.value ? Number(ini.value) : null;
      datos.block_end = fin.value ? Number(fin.value) : null;
    } else datos.goal = meta.value ? Number(meta.value) : null;
    try { await q(sb.from('sellers').update(datos).eq('id', s.seller_id)); cerrar(); aviso('Guardado.', 'exito'); vistaRifa(r.id); }
    catch (e) { avisoError(e); }
  } },
    campo('Nombre', nombre), campo('Teléfono', tel),
    r.sale_mode !== 'free' ? el('div', { class: 'dos-columnas' }, campo('Desde el número', ini), campo('Hasta el número', fin)) : campo('Meta personal', meta),
    el('button', { class: 'btn', type: 'submit' }, 'Guardar'),
    el('div', { class: 'fila-botones' },
      el('button', { type: 'button', class: 'btn btn-sec btn-chico', onclick: async () => {
        if (!(await confirmar('Se creará un enlace nuevo y el anterior dejará de funcionar. ¿Continuar?'))) return;
        try { await rpc('regenerate_seller_token', { p_seller: s.seller_id }); cerrar(); aviso('Enlace nuevo creado. Envíaselo al papá.', 'exito'); vistaRifa(r.id); } catch (e) { avisoError(e); }
      } }, 'Crear enlace nuevo'),
      s.sold === 0 ? el('button', { type: 'button', class: 'btn btn-peligro btn-chico', onclick: async () => {
        if (!(await confirmar(`¿Quitar a ${s.name} de la rifa?`, { si: 'Quitar', peligro: true }))) return;
        try { await rpc('seller_release', { p_token: s.token }); await q(sb.from('sellers').delete().eq('id', s.seller_id)); cerrar(); vistaRifa(r.id); } catch (e) { avisoError(e); }
      } }, 'Quitar de la rifa') : null)),
  { titulo: s.name });
}

// --- Pestaña Ventas ---
async function pestanaVentas(r) {
  const ventas = await rpc('raffle_buyers', { p_raffle: r.id });
  if (!ventas.length) return el('p', { class: 'vacio' }, 'Todavía no hay ventas.');
  const lista = el('div', { class: 'ventas' });
  const pintarLista = () => {
    const f = R.buscar.toLowerCase();
    const vis = ventas.filter((v) => !f || [v.buyer_name, v.buyer_phone, v.seller_name, ...v.tickets.map((t) => String(t.number))].join(' ').toLowerCase().includes(f));
    vaciar(lista, vis.map((v) => {
      const todos = v.tickets.every((t) => t.paid);
      const pendiente = v.status === 'pending';
      return el('article', { class: 'venta' + (pendiente ? ' venta-pendiente' : '') },
        el('div', { class: 'venta-cabeza' }, el('p', { class: 'venta-comprador' }, v.buyer_name, v.buyer_phone ? el('small', {}, ` · ${v.buyer_phone}`) : ''), el('p', { class: 'venta-monto' }, dinero(v.amount))),
        el('ul', { class: 'venta-nums' }, v.tickets.map((t) => el('li', { class: t.paid ? 'pagado' : 'pendiente' }, num(t.number, r.total_tickets)))),
        el('p', { class: 'venta-estado' }, pendiente
          ? `Apartado por enlace de ${v.seller_name}, falta que lo confirme · vence ${haceCuantoFuturo(v.expires_at)}`
          : `${todos ? 'Pagada' : 'Pendiente de pago'} · Vendió ${v.seller_name}${v.source === 'buyer_link' ? ' (por enlace)' : ''} · ${haceCuanto(v.created_at)}`),
        el('div', { class: 'fila-botones fila-izq' },
          pendiente ? null : el('button', { class: 'btn btn-sec btn-chico', onclick: async () => {
            try { await rpc('admin_mark_paid', { p_sale_id: v.sale_id, p_paid: !todos }); vistaRifa(r.id); } catch (e) { avisoError(e); }
          } }, todos ? 'Marcar pendiente' : 'Marcar pagada'),
          el('button', { class: 'btn btn-peligro btn-chico', onclick: async () => {
            if (!(await confirmar(`¿Cancelar ${pendiente ? 'el apartado' : 'la venta'} de ${v.buyer_name}? Sus números volverán a estar disponibles.`, { si: 'Cancelar venta', no: 'No', peligro: true }))) return;
            try { await rpc('admin_cancel_sale', { p_sale_id: v.sale_id }); aviso('Venta cancelada.'); vistaRifa(r.id); } catch (e) { avisoError(e); }
          } }, pendiente ? 'Cancelar apartado' : 'Cancelar venta')));
    }));
  };
  const buscador = el('input', { type: 'search', placeholder: 'Buscar por comprador, papá o número', value: R.buscar,
    oninput: (e) => { R.buscar = e.target.value; pintarLista(); } });
  pintarLista();
  return el('div', {},
    el('div', { class: 'fila-botones fila-izq' }, buscador,
      el('button', { class: 'btn btn-sec btn-chico', onclick: () => exportarCSV(`ventas-${r.name}.csv`,
        [['Número', 'Comprador', 'Teléfono', 'Vendió', 'Pagado', 'Fecha']],
        ventas.filter((v) => v.status !== 'pending').flatMap((v) => v.tickets.map((t) => [t.number, v.buyer_name, v.buyer_phone || '', v.seller_name, t.paid ? 'Sí' : 'No', new Date(v.created_at).toLocaleString('es-MX')]))) }, 'Descargar Excel (CSV)')),
    lista);
}

function haceCuantoFuturo(iso) {
  const h = Math.round((new Date(iso).getTime() - Date.now()) / 3600000);
  return h <= 0 ? 'en menos de una hora' : `en ${h} h`;
}

function exportarCSV(nombre, encabezado, filas) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '﻿' + [...encabezado, ...filas].map((f) => f.map(esc).join(',')).join('\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: nombre.replace(/[^\w.-]+/g, '-') });
  document.body.append(a); a.click(); a.remove();
}

// --- Pestaña Números ---
async function pestanaNumeros(r, tickets, stats) {
  if (!tickets.length) return el('p', { class: 'vacio' }, 'Los números se crean al activar la rifa.');
  const nombres = new Map(stats.map((s) => [s.seller_id, s.name]));
  const ventas = await rpc('raffle_buyers', { p_raffle: r.id });
  const porNumero = new Map();
  for (const v of ventas) for (const t of v.tickets) porNumero.set(t.number, { ...v, pagado: t.paid });

  const detalle = (n) => {
    const v = porNumero.get(n);
    if (!v) return;
    const otros = v.tickets.map((t) => num(t.number, r.total_tickets));
    hoja(el('div', { class: 'detalle-num' },
      el('p', { class: 'detalle-grande' }, num(n, r.total_tickets)),
      el('dl', { class: 'resumen' },
        el('dt', {}, 'Comprador'), el('dd', {}, v.buyer_name),
        el('dt', {}, 'Teléfono'), el('dd', {}, v.buyer_phone || 'No registrado'),
        el('dt', {}, 'Vendió'), el('dd', {}, v.seller_name),
        el('dt', {}, 'Pago'), el('dd', {}, v.pagado ? 'Pagado' : 'Pendiente de pago'),
        el('dt', {}, 'Fecha'), el('dd', {}, new Date(v.created_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })),
        otros.length > 1 ? [el('dt', {}, 'En la misma compra'), el('dd', {}, otros.join(', '))] : null),
      v.buyer_phone ? el('a', { class: 'btn btn-whatsapp', target: '_blank', rel: 'noopener',
        href: linkWhatsApp(v.buyer_phone, `Hola ${v.buyer_name}, te escribimos de la rifa "${r.name}". `) }, 'Escribirle por WhatsApp') : null),
    { titulo: `Número ${num(n, r.total_tickets)}` });
  };

  return el('div', {},
    el('p', { class: 'ayuda' }, 'Toca un número vendido para ver quién lo compró.'),
    el('ul', { class: 'leyenda' },
      el('li', {}, el('i', { class: 'n-libre' }), 'Disponible'), el('li', {}, el('i', { class: 'n-apartado' }), 'Apartado'),
      el('li', {}, el('i', { class: 'n-vendido' }), 'Vendido y pagado'), el('li', {}, el('i', { class: 'n-pendiente' }), 'Vendido sin pagar')),
    el('div', { class: 'tablero' }, tickets.map((t) => {
      const apartado = t.status === 'held' && new Date(t.hold_until) > new Date();
      const vendido = t.status === 'sold';
      const cls = vendido ? (t.paid ? 'n-vendido' : 'n-pendiente') : apartado ? 'n-apartado' : 'n-libre';
      const txt = num(t.number, r.total_tickets);
      return vendido
        ? el('button', { class: `n ${cls}`, title: `Vendió ${nombres.get(t.seller_id) || ''}`, 'aria-label': `Número ${txt}, vendido. Ver comprador`, onclick: () => detalle(t.number) }, txt)
        : el('span', { class: `n ${cls}` }, txt);
    })));
}

// --- Pestaña Ajustes ---
function pestanaConfig(r) {
  const ganador = el('input', { type: 'number', min: 1, max: r.total_tickets, placeholder: 'Opcional' });
  return el('div', { class: 'ajustes' },
    el('dl', { class: 'resumen' },
      el('dt', {}, 'Modo de venta'), el('dd', {}, MODOS[r.sale_mode][0]),
      el('dt', {}, 'Precio por boleto'), el('dd', {}, dinero(r.ticket_price)),
      el('dt', {}, 'Apartado del papá'), el('dd', {}, `${r.hold_minutes} minutos`),
      el('dt', {}, 'Apartado del comprador'), el('dd', {}, `${r.reserve_hours || 24} horas`),
      el('dt', {}, 'Cómo se sortea'), el('dd', {}, r.draw_method || 'Sin definir')),
    el('a', { class: 'btn btn-sec', href: `#/rifa/${r.id}/editar` }, 'Editar datos y fecha del sorteo'),
    ['active', 'pending_payment'].includes(r.status) ? el('form', { class: 'form form-compacto', onsubmit: async (ev) => {
      ev.preventDefault();
      if (!(await confirmar('Al cerrar la rifa ya no se podrán vender números y se entregará la insignia de mejor vendedor. ¿Cerrar?', { si: 'Cerrar rifa' }))) return;
      try { await rpc('close_raffle', { p_raffle: r.id, p_winning_number: ganador.value ? Number(ganador.value) : null }); aviso('Rifa cerrada.', 'exito'); R.pestana = 'papas'; vistaRifa(r.id); }
      catch (e) { avisoError(e); }
    } }, el('h2', { class: 'sub' }, 'Cerrar la rifa'), campo('Número ganador', ganador), el('button', { class: 'btn', type: 'submit' }, 'Cerrar rifa')) : null,
    r.status === 'draft' ? el('button', { class: 'btn btn-peligro', onclick: async () => {
      if (!(await confirmar(`¿Eliminar la rifa "${r.name}"? Esta acción no se puede deshacer.`, { si: 'Eliminar', peligro: true }))) return;
      try { await q(sb.from('raffles').delete().eq('id', r.id)); aviso('Rifa eliminada.'); ir(`#/club/${r.club_id}`); } catch (e) { avisoError(e); }
    } }, 'Eliminar borrador') : null);
}

// ---------- Panel RKN Sports ----------
async function vistaRKN() {
  await cargarClubes();
  if (!S.esRKN) throw new Error('SIN_PERMISO');
  aplicarTema('general');
  const [st, clubes, pendientes, ajustes, rifasTodas] = await Promise.all([
    rpc('platform_stats'),
    q(sb.from('clubs').select('*').order('created_at', { ascending: false })),
    q(sb.from('raffles').select('id,name,club_id,total_tickets,created_at').eq('status', 'pending_payment').order('created_at')),
    q(sb.from('platform_settings').select('*')),
    q(sb.from('raffles').select('id,name,club_id,created_at')),
  ]);
  const visto = ultimaVisitaRKN();
  const esNuevo = (iso) => new Date(iso).getTime() > visto;
  const clubesNuevos = clubes.filter((c) => esNuevo(c.created_at));
  const rifasNuevas = rifasTodas.filter((r) => esNuevo(r.created_at));
  localStorage.setItem(CLAVE_VISTO, String(Date.now()));
  S.novedadesRKN = 0;
  const nombreClub = new Map(clubes.map((c) => [c.id, c.name]));
  const aj = ajustes[0];

  const kpi = (etq, val, extra) => el('div', { class: 'kpi' }, el('dd', {}, val), el('dt', {}, etq), extra ? el('small', {}, extra) : null);
  const maxT = Math.max(1, ...st.monthly.map((m) => m.tickets_sold));
  const grafica = el('div', { class: 'grafica', role: 'img', 'aria-label': 'Boletos vendidos por mes en los últimos 12 meses' },
    st.monthly.map((m) => el('div', { class: 'grafica-col', title: `${m.month}: ${m.tickets_sold} boletos, ${m.new_clubs} clubes nuevos` },
      el('span', { class: 'grafica-val' }, m.tickets_sold || ''),
      el('span', { class: 'grafica-barra', style: { height: Math.max(2, (m.tickets_sold / maxT) * 140) + 'px' } }),
      el('span', { class: 'grafica-mes' }, new Date(m.month + '-15').toLocaleDateString('es-MX', { month: 'short' })),
      el('span', { class: 'grafica-clubes' }, m.new_clubs ? `+${m.new_clubs}` : ''))));

  const tablaClubes = el('table', { class: 'tabla' },
    el('thead', {}, el('tr', {}, ['Club', 'Ciudad', 'Disciplina', 'Registro', 'Estado', ''].map((h) => el('th', {}, h)))),
    el('tbody', {}, clubes.map((c) => el('tr', {},
      el('td', {}, el('a', { href: `#/club/${c.id}` }, c.name), esNuevo(c.created_at) ? el('span', { class: 'estado estado-nuevo' }, 'Nuevo') : null), el('td', {}, c.city || ''), el('td', {}, tema(c.discipline).nombre),
      el('td', {}, fechaCorta(c.created_at)), el('td', {}, el('span', { class: `estado estado-club-${c.status}` }, ESTADOS_CLUB[c.status])),
      el('td', {}, el('select', { 'aria-label': `Cambiar estado de ${c.name}`, onchange: async (e) => {
        try { await rpc('platform_set_club_status', { p_club: c.id, p_status: e.target.value }); aviso('Estado actualizado.', 'exito'); } catch (err) { avisoError(err); }
      } }, Object.entries(ESTADOS_CLUB).map(([k, v]) => el('option', { value: k, selected: k === c.status }, v))))))));

  const auto = el('input', { type: 'checkbox', checked: aj.auto_approve_clubs });
  const limite = el('input', { type: 'number', min: 0, value: aj.free_ticket_limit });
  const precio = el('input', { type: 'number', min: 0, value: aj.price_per_raffle });

  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const partes = [
    clubesNuevos.length ? plural(clubesNuevos.length, 'club nuevo', 'clubes nuevos') : null,
    rifasNuevas.length ? plural(rifasNuevas.length, 'rifa nueva', 'rifas nuevas') : null,
    pendientes.length ? plural(pendientes.length, 'rifa esperando pago', 'rifas esperando pago') : null,
  ].filter(Boolean);
  const novedades = el('section', { class: 'banda ' + (partes.length ? 'banda-alerta' : 'banda-info') },
    el('p', {}, el('strong', {}, visto ? `Desde tu última visita (${haceCuanto(new Date(visto).toISOString())}): ` : 'Primera visita al panel: '),
      partes.length ? partes.join(', ') + '.' : 'sin novedades.'),
    clubesNuevos.length ? el('ul', { class: 'novedades' }, clubesNuevos.slice(0, 10).map((c) => el('li', {},
      el('a', { href: `#/club/${c.id}` }, c.name), ` · ${[tema(c.discipline).nombre, c.city].filter(Boolean).join(', ')} · ${haceCuanto(c.created_at)}`))) : null);

  vaciar(app, marco(
    el('h1', {}, 'Panel RKN Sports'),
    novedades,
    el('dl', { class: 'kpis kpis-grandes' },
      kpi('Clubes', st.clubs.total, `${st.clubs.with_active_raffle} con rifa activa`),
      kpi('Rifas', st.raffles.total, `${st.raffles.active} activas · ${st.raffles.closed} cerradas`),
      kpi('Boletos vendidos', st.tickets.sold.toLocaleString('es-MX')),
      kpi('Recaudado por clubes', dinero(st.tickets.reported_amount), 'Según ventas marcadas como pagadas'),
      kpi('Ingresos RKN', dinero(st.revenue), `${st.raffles.paid_plan} rifas pagadas`),
      kpi('Personas', st.people.sellers + st.people.club_admins, `${st.people.club_admins} admins · ${st.people.sellers} papás · ${st.people.buyers} compradores`)),
    el('h2', { class: 'sub' }, 'Boletos vendidos por mes'), el('p', { class: 'ayuda' }, 'El número verde bajo cada mes son los clubes nuevos.'), grafica,
    pendientes.length ? [el('h2', { class: 'sub' }, `Rifas pendientes de pago (${pendientes.length})`),
      el('ul', { class: 'papas' }, pendientes.map((p) => el('li', { class: 'papa' },
        el('p', { class: 'papa-nombre' }, `${p.name} · ${nombreClub.get(p.club_id) || ''}`),
        el('p', { class: 'papa-datos' }, `${p.total_tickets} números · solicitada ${haceCuanto(p.created_at)}`),
        el('button', { class: 'btn btn-chico', onclick: async () => {
          if (!(await confirmar(`¿Confirmas que recibiste el pago de "${p.name}"? La rifa se activará.`, { si: 'Activar rifa' }))) return;
          try { await rpc('platform_mark_raffle_paid', { p_raffle: p.id }); aviso('Rifa activada.', 'exito'); vistaRKN(); } catch (e) { avisoError(e); }
        } }, 'Pago recibido: activar'))))] : null,
    el('h2', { class: 'sub' }, 'Clubes con más ventas'),
    el('ol', { class: 'ranking' }, st.top_clubs.map((c, i) => el('li', { class: 'rank' },
      el('span', { class: 'rank-pos' }, i + 1), el('span', { class: 'rank-nombre' }, `${c.name}${c.city ? ' · ' + c.city : ''}`),
      el('span', { class: 'rank-ins' }, `${c.raffles} rifas`), el('span', { class: 'rank-vendidos' }, c.tickets_sold)))),
    el('div', { class: 'fila-botones fila-izq' }, el('h2', { class: 'sub' }, `Clubes (${clubes.length})`),
      el('button', { class: 'btn btn-sec btn-chico', onclick: () => exportarCSV('clubes-rkn.csv', [['Club', 'Liga', 'Ciudad', 'Disciplina', 'Responsable', 'Teléfono', 'Estado', 'Registro']],
        clubes.map((c) => [c.name, c.league, c.city, tema(c.discipline).nombre, c.contact_name, c.contact_phone, ESTADOS_CLUB[c.status], fechaCorta(c.created_at)])) }, 'Descargar Excel (CSV)')),
    el('div', { class: 'tabla-scroll' }, tablaClubes),
    el('h2', { class: 'sub' }, 'Ajustes de la plataforma'),
    el('form', { class: 'form form-compacto', onsubmit: async (ev) => {
      ev.preventDefault();
      try {
        await q(sb.from('platform_settings').update({ auto_approve_clubs: auto.checked, free_ticket_limit: Number(limite.value), price_per_raffle: Number(precio.value) }).eq('id', 1));
        aviso('Ajustes guardados.', 'exito');
      } catch (e) { avisoError(e); }
    } },
      el('label', { class: 'check' }, auto, ' Aprobar clubes nuevos automáticamente'),
      el('div', { class: 'dos-columnas' }, campo('Números gratis por rifa (hasta)', limite), campo('Precio por rifa (MXN)', precio)),
      el('button', { class: 'btn', type: 'submit' }, 'Guardar ajustes'))));
}

// ---------- Enrutador ----------
async function enrutar() {
  const h = location.hash || '#/';
  const inv = h.match(/^#\/invitacion\/([0-9a-f-]{36})/i);
  if (inv) localStorage.setItem('rkn-invitacion', inv[1]);
  if (!S.sesion) return vistaAcceso();
  if (inv) return ir('#/');
  cargando();
  let m;
  try {
    if (h === '#/' || h === '#') await vistaInicio();
    else if (h === '#/club-nuevo') { await cargarClubes(); vistaRegistroClub(false); }
    else if ((m = h.match(/^#\/club\/([\w-]+)\/nueva$/))) await vistaFormRifa(m[1]);
    else if ((m = h.match(/^#\/club\/([\w-]+)\/editar$/))) { const c = (await q(sb.from('clubs').select('*').eq('id', m[1])))[0]; vistaRegistroClub(false, c); }
    else if ((m = h.match(/^#\/club\/([\w-]+)$/))) await vistaClub(m[1]);
    else if ((m = h.match(/^#\/rifa\/([\w-]+)\/editar$/))) await vistaFormRifa(null, m[1]);
    else if ((m = h.match(/^#\/rifa\/([\w-]+)$/))) { R.buscar = ''; await vistaRifa(m[1]); }
    else if (h === '#/rkn') await vistaRKN();
    else ir('#/');
    window.scrollTo(0, 0);
  } catch (e) { pantallaError(e); }
}

async function iniciar() {
  const { data, error } = await sb.auth.getSession();
  if (error) { console.error(error); errorAcceso = errorAcceso || error.message; }
  S.sesion = data.session;
  sb.auth.onAuthStateChange((evento, sesion) => {
    const antes = !!S.sesion;
    S.sesion = sesion;
    if (antes !== !!sesion) enrutar();
  });
  window.addEventListener('hashchange', enrutar);
  enrutar();
}
iniciar();
