# RKN Sports · Herramienta de rifas

Sitio web estático (HTML, CSS y JavaScript) que usa Supabase como base de datos. No necesita instalar nada ni compilar.

## Estructura

| Archivo | Qué es |
| --- | --- |
| `index.html` + `js/admin.js` | Acceso con Google/Facebook, panel del club y panel de RKN Sports (`/#/rkn`) |
| `vender.html` + `js/vender.js` | Vista del papá vendedor, se abre con su enlace personal `/v/<enlace>` |
| `js/temas.js` | Disciplinas: nombres de insignias, mensajes y colores |
| `js/config.js` | Datos de Supabase y texto de pago de rifas |
| `css/app.css` | Diseño |
| `vercel.json` | Hace que `/v/<enlace>` abra la vista del vendedor |

## Publicar

1. Sube todo el contenido de esta carpeta a un repositorio de GitHub (la raíz del repositorio debe tener `index.html`).
2. En Vercel: Add New → Project → importa el repositorio. Framework Preset: **Other**. Sin comando de build. Deploy.
3. En Supabase → Authentication → URL Configuration:
   - Site URL: la dirección que te dio Vercel (ej. `https://rkn-sports.vercel.app`)
   - Redirect URLs: agrega `https://rkn-sports.vercel.app/**`
4. Configura Google (y después Facebook) en Supabase → Authentication → Sign In / Providers.
5. Entra al sitio con tu cuenta de Google y ejecuta `02_hacerme_super_admin.sql` con tu correo.

## Agregar una disciplina

1. En `js/temas.js`, copia un bloque (por ejemplo `voleibol`) con una clave nueva y cambia los textos.
2. En Supabase, agrega la clave a las reglas `discipline in (...)` de las tablas `clubs` y `raffles`.
