// Temas por disciplina: nombres de insignias, mensajes y colores.
// Para agregar una disciplina nueva, copia un bloque y cambia los textos.
// La clave (beisbol, futbol, ...) debe existir también en la base de datos.

export const INSIGNIAS = [
  { id: 'first_sale',     como: 'Vende tu primer boleto' },
  { id: 'halfway',        como: 'Llega a la mitad de tu meta', requiereMeta: true },
  { id: 'complete',       como: 'Completa tu meta de boletos', requiereMeta: true },
  { id: 'first_complete', como: 'Sé el primero en completar su meta', requiereMeta: true },
  { id: 'all_paid',       como: 'Completa tu meta con todo cobrado', requiereMeta: true },
  { id: 'triple_day',     como: 'Vende 3 boletos en un mismo día' },
  { id: 'relief',         como: 'Vende un número del bloque de otro papá', soloModo: 'blocks_open' },
  { id: 'closer',         como: 'Vende el último boleto de la rifa' },
  { id: 'mvp',            como: 'Termina la rifa como el mejor vendedor' },
];

// Orden para elegir qué insignia celebrar primero
export const PRIORIDAD = ['mvp', 'first_complete', 'closer', 'complete', 'all_paid', 'halfway', 'first_sale', 'relief', 'triple_day'];

export const DISCIPLINAS = {
  beisbol: {
    nombre: 'Béisbol', icono: '⚾', color: '#C8102E', fondo: '#0E2A47',
    insignias: {
      first_sale:     ['Primer Hit', '⚾', '¡Primer hit! Ya estás en base. ¡Vamos por más!'],
      halfway:        ['Llegando a Segunda', '🏃', '¡Felicidades, ya estás a la mitad del camino!'],
      complete:       ['Home Run', '🏠', '¡Home Run! Completaste todos tus boletos.'],
      first_complete: ['Primer Home Run', '🥇', '¡Eres el primero en dar Home Run en esta rifa!'],
      all_paid:       ['Juego Perfecto', '💰', '¡Juego perfecto! Vendiste y cobraste todo.'],
      triple_day:     ['Triple', '🔥', '¡Triple! Tres boletos en un solo día.'],
      relief:         ['Relevista', '🧤', 'Entraste de relevo y vendiste números de otro bloque.'],
      closer:         ['Cerrador', '🎯', '¡Cerrador! Vendiste el último boleto de la rifa.'],
      mvp:            ['MVP', '👑', '¡MVP de la rifa! Nadie vendió más que tú.'],
    },
    metas: { 50: '¡Vamos a la mitad del juego!', 75: '¡Séptima entrada, a cerrar!', 100: '¡Grand Slam! Vendimos todos los boletos.' },
  },
  futbol: {
    nombre: 'Fútbol', icono: '⚽', color: '#0F8A4A', fondo: '#0C2E22',
    insignias: {
      first_sale:     ['Primer Gol', '⚽', '¡Primer gol! Ya abriste el marcador.'],
      halfway:        ['Medio Tiempo', '⏱️', '¡Medio tiempo! Ya vas a la mitad del camino.'],
      complete:       ['Golazo', '🥅', '¡Golazo! Completaste todos tus boletos.'],
      first_complete: ['Gol de Oro', '🥇', '¡Gol de oro! Fuiste el primero en completar.'],
      all_paid:       ['Juego Limpio', '💰', '¡Juego limpio! Vendiste y cobraste todo.'],
      triple_day:     ['Hat-trick', '🎩', '¡Hat-trick! Tres boletos en un solo día.'],
      relief:         ['Asistencia', '🤝', '¡Asistencia! Vendiste números de otro bloque.'],
      closer:         ['Gol de Último Minuto', '🎯', '¡Gol de último minuto! Vendiste el último boleto.'],
      mvp:            ['Balón de Oro', '👑', '¡Balón de Oro! Nadie vendió más que tú.'],
    },
    metas: { 50: '¡Ganamos el primer tiempo!', 75: '¡Últimos minutos, a cerrar!', 100: '¡Campeones! Vendimos todos los boletos.' },
  },
  basquetbol: {
    nombre: 'Básquetbol', icono: '🏀', color: '#E0661B', fondo: '#2B1B12',
    insignias: {
      first_sale:     ['Primera Canasta', '🏀', '¡Primera canasta! Ya estás en el marcador.'],
      halfway:        ['Medio Tiempo', '⏱️', '¡Medio tiempo! Ya vas a la mitad del camino.'],
      complete:       ['Clavada', '🔥', '¡Clavada! Completaste todos tus boletos.'],
      first_complete: ['Primera Clavada', '🥇', '¡Primera clavada de la rifa!'],
      all_paid:       ['Swish', '💰', '¡Swish! Vendiste y cobraste todo.'],
      triple_day:     ['Triple', '🎯', '¡Triple! Tres boletos en un solo día.'],
      relief:         ['Asistencia', '🤝', '¡Asistencia! Vendiste números de otro bloque.'],
      closer:         ['Tiro de Último Segundo', '⏰', '¡Tiro de último segundo! Vendiste el último boleto.'],
      mvp:            ['MVP', '👑', '¡MVP de la rifa! Nadie vendió más que tú.'],
    },
    metas: { 50: '¡Ganando al medio tiempo!', 75: '¡Último cuarto!', 100: '¡Campeones! Vendimos todos los boletos.' },
  },
  voleibol: {
    nombre: 'Voleibol', icono: '🏐', color: '#1F63D1', fondo: '#10213F',
    insignias: {
      first_sale:     ['Primer Punto', '🏐', '¡Primer punto! Ya estás en juego.'],
      halfway:        ['Cambio de Cancha', '🔄', '¡Cambio de cancha! Ya vas a la mitad.'],
      complete:       ['Set Ganado', '🏆', '¡Set ganado! Completaste todos tus boletos.'],
      first_complete: ['Ace', '🥇', '¡Ace! Fuiste el primero en completar.'],
      all_paid:       ['Recepción Perfecta', '💰', '¡Recepción perfecta! Vendiste y cobraste todo.'],
      triple_day:     ['Racha de Saques', '🔥', '¡Racha de saques! Tres boletos en un día.'],
      relief:         ['Colocador', '🤝', '¡Colocador! Vendiste números de otro bloque.'],
      closer:         ['Punto de Partido', '🎯', '¡Punto de partido! Vendiste el último boleto.'],
      mvp:            ['MVP', '👑', '¡MVP de la rifa! Nadie vendió más que tú.'],
    },
    metas: { 50: '¡Ganamos el primer set!', 75: '¡Punto de set!', 100: '¡Ganamos el partido! Vendimos todo.' },
  },
  general: {
    nombre: 'General', icono: '⭐', color: '#5B3FD0', fondo: '#1E1A3A',
    insignias: {
      first_sale:     ['Primera Venta', '⭐', '¡Primera venta! Ya arrancaste.'],
      halfway:        ['A la Mitad', '🚀', '¡Ya vas a la mitad del camino!'],
      complete:       ['Meta Cumplida', '🏆', '¡Meta cumplida! Vendiste todos tus boletos.'],
      first_complete: ['Primero en la Meta', '🥇', '¡Fuiste el primero en cumplir su meta!'],
      all_paid:       ['Cuentas Claras', '💰', '¡Cuentas claras! Vendiste y cobraste todo.'],
      triple_day:     ['Racha de 3', '🔥', '¡Racha de 3! Tres boletos en un día.'],
      relief:         ['Buen Compañero', '🤝', 'Ayudaste vendiendo números de otro bloque.'],
      closer:         ['Cierre de Oro', '🎯', '¡Cierre de oro! Vendiste el último boleto.'],
      mvp:            ['Mejor Vendedor', '👑', '¡Mejor vendedor de la rifa!'],
    },
    metas: { 50: '¡Vamos a la mitad!', 75: '¡Ya casi llegamos!', 100: '¡Meta cumplida! Vendimos todos los boletos.' },
  },
};

export function tema(disciplina) {
  return DISCIPLINAS[disciplina] || DISCIPLINAS.general;
}

export function insignia(disciplina, id) {
  const [nombre, icono, mensaje] = tema(disciplina).insignias[id] || [id, '🏅', ''];
  return { id, nombre, icono, mensaje };
}

export function aplicarTema(disciplina) {
  const t = tema(disciplina);
  document.documentElement.style.setProperty('--equipo', t.color);
  document.documentElement.style.setProperty('--equipo-fondo', t.fondo);
  document.documentElement.dataset.disciplina = disciplina || 'general';
}
