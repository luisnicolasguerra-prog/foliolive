'use strict';
const $ = id => document.getElementById(id);
const BORRADOR = 'foliolive.borrador', CONFIG = 'foliolive.github';
let d, repId, canId;
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const rep = () => d.repertorios.find(r => r.id === repId);
const cancion = () => d.canciones.find(c => c.id === canId);
const estado = t => { $('estado').textContent = t; };
// "base" = versión publicada de la que partió este borrador
let base = null;
function guardar(sucio = true) {
  estado(escribir(BORRADOR, { datos: d, base, sucio }) ? 'Borrador guardado en este equipo (todavía sin publicar).' : '⚠ No se pudo guardar el borrador. Usá "Descargar copia".');
}

function usar(nuevo) {
  d = nuevo;
  repId = d.repertorios.some(r => r.id === repId) ? repId : (d.repertorios.find(r => r.id === d.activo) || d.repertorios[0]).id;
  canId = d.canciones.some(c => c.id === canId) ? canId : rep().canciones[0] || (d.canciones[0] || {}).id;
  pintar(); abrirCancion();
}

function boton(texto, accion, clase, etiqueta) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = texto; b.onclick = accion;
  if (clase) b.className = clase;
  if (etiqueta) b.title = etiqueta;
  return b;
}
function fila(c, ...extras) {
  const li = document.createElement('li');
  li.append(boton(c.titulo || '(sin título)', () => { canId = c.id; pintar(); abrirCancion(); }, 'nom' + (c.id === canId ? ' sel' : '')), ...extras);
  return li;
}
function mover(i, paso) {
  const l = rep().canciones, j = i + paso;
  if (j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j], l[i]];
  guardar(); pintar();
}
function pintar() {
  const r = rep();
  r.canciones = r.canciones.filter(id => d.canciones.some(c => c.id === id));
  $('selRep').replaceChildren(...d.repertorios.map(x => new Option(x.nombre, x.id, false, x.id === repId)));
  $('activo').checked = d.activo === repId;
  $('orden').replaceChildren(...r.canciones.map((id, i) => fila(d.canciones.find(c => c.id === id),
    boton('↑', () => mover(i, -1), '', 'Subir'), boton('↓', () => mover(i, 1), '', 'Bajar'),
    boton('✕', () => { r.canciones.splice(i, 1); guardar(); pintar(); }, '', 'Quitar del repertorio'))));
  $('resto').replaceChildren(...d.canciones.filter(c => !r.canciones.includes(c.id))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'))
    .map(c => fila(c, boton('+', () => { r.canciones.push(c.id); guardar(); pintar(); }, '', 'Sumar al repertorio'))));
}
function medir() {
  const c = cancion();
  if (!c) { $('medida').textContent = ''; return; }
  const l = c.letra.replace(/\s+$/, '').split('\n');
  const n = l.length, ancho = Math.max(...l.map(x => x.length));
  $('medida').textContent = `${n} renglones · el más largo tiene ${ancho} letras` +
    (n > 42 || ancho > 34 ? ' · ⚠ en el celular la letra se va a ver chica' : '');
}
function abrirCancion() {
  const c = cancion();
  $('titulo').value = c ? c.titulo : '';
  $('letra').value = c ? c.letra : '';
  $('titulo').disabled = $('letra').disabled = !c;
  medir();
}

$('titulo').oninput = e => { cancion().titulo = e.target.value; guardar(); pintar(); };
$('letra').oninput = e => { cancion().letra = e.target.value; guardar(); medir(); };
$('selRep').onchange = e => { repId = e.target.value; pintar(); };
$('activo').onchange = () => { d.activo = repId; guardar(); pintar(); };
$('nueva').onclick = () => {
  const c = { id: uid('c'), titulo: 'Nueva canción', letra: '' };
  d.canciones.push(c); rep().canciones.push(c.id); canId = c.id;
  guardar(); pintar(); abrirCancion(); $('titulo').select();
};
$('eliminar').onclick = () => {
  const c = cancion();
  if (!c || !confirm(`¿Eliminar "${c.titulo}" de todos los repertorios?`)) return;
  d.canciones = d.canciones.filter(x => x !== c);
  d.repertorios.forEach(r => { r.canciones = r.canciones.filter(id => id !== c.id); });
  canId = null; guardar(); usar(d);
};
$('nuevoRep').onclick = () => {
  const nombre = prompt('Nombre del evento o repertorio:');
  if (!nombre) return;
  const copia = confirm('¿Empezar copiando las canciones del repertorio actual?\nAceptar = copiar · Cancelar = vacío');
  const r = { id: uid('r'), nombre, canciones: copia ? [...rep().canciones] : [] };
  d.repertorios.push(r); repId = r.id; guardar(); pintar();
};
$('renombrar').onclick = () => {
  const n = prompt('Nuevo nombre:', rep().nombre);
  if (n) { rep().nombre = n; guardar(); pintar(); }
};
$('borrarRep').onclick = () => {
  if (d.repertorios.length < 2) return alert('Tiene que quedar al menos un repertorio.');
  if (!confirm(`¿Borrar el repertorio "${rep().nombre}"? Las canciones no se borran.`)) return;
  d.repertorios = d.repertorios.filter(r => r.id !== repId);
  if (d.activo === repId) d.activo = d.repertorios[0].id;
  repId = null; guardar(); usar(d);
};

$('descargar').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }));
  a.download = 'repertorio.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('abrir').onclick = () => $('fJson').click();
$('fJson').onchange = async e => {
  try {
    const n = JSON.parse(await e.target.files[0].text());
    if (!validar(n)) throw 0;
    if (confirm('Esto reemplaza el borrador actual. ¿Seguir?')) { usar(n); guardar(); }
  } catch (x) { alert('Ese archivo no es un repertorio válido.'); }
  e.target.value = '';
};
$('txt').onclick = () => $('fTxt').click();
$('fTxt').onchange = async e => {
  let n = 0;
  for (const f of e.target.files) {
    const buf = await f.arrayBuffer();
    let letra;
    // El Bloc de notas viejo guarda en ANSI: se detecta para no romper tildes y eñes
    try { letra = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (x) { letra = new TextDecoder('windows-1252').decode(buf); }
    letra = letra.replace(/\r/g, '');
    const titulo = f.name.replace(/\.txt$/i, '');
    let c = d.canciones.find(x => x.titulo.toLowerCase() === titulo.toLowerCase());
    if (!c) { c = { id: uid('c'), titulo, letra: '' }; d.canciones.push(c); rep().canciones.push(c.id); }
    c.letra = letra; canId = c.id; n++;
  }
  e.target.value = ''; guardar(); pintar(); abrirCancion();
  estado(n + ' canciones importadas. Falta publicar.');
};
$('traer').onclick = async () => {
  if (!confirm('Esto descarta los cambios sin publicar. ¿Seguir?')) return;
  try { const p = await bajarPublicado(); base = p.actualizado; usar(p); guardar(false); estado('Se cargó lo publicado.'); }
  catch (e) { estado('⚠ No se pudo traer. Revisá la conexión.'); }
};

function config() {
  const c = leer(CONFIG) || {};
  // En usuario.github.io/repositorio/ los datos se deducen de la dirección
  const enPages = location.hostname.endsWith('.github.io');
  $('usuario').value = c.usuario || (enPages ? location.hostname.split('.')[0] : '');
  $('repo').value = c.repo || (enPages ? location.pathname.split('/')[1] : '');
  $('token').value = c.token || '';
  $('dlg').returnValue = '';
  $('dlg').showModal();
}
$('config').onclick = config;
$('dlg').onclose = () => {
  if ($('dlg').returnValue !== 'ok') return;
  escribir(CONFIG, { usuario: $('usuario').value.trim(), repo: $('repo').value.trim(), token: $('token').value.trim() });
  estado('Configuración guardada.');
};

const aBase64 = t => { let s = ''; new TextEncoder().encode(t).forEach(b => { s += String.fromCharCode(b); }); return btoa(s); };
const deBase64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)));

$('publicar').onclick = async () => {
  const c = leer(CONFIG);
  if (!c || !c.usuario || !c.repo || !c.token) return config();
  const url = `https://api.github.com/repos/${encodeURIComponent(c.usuario)}/${encodeURIComponent(c.repo)}/contents/repertorio.json`;
  const cab = { Authorization: 'Bearer ' + c.token, Accept: 'application/vnd.github+json' };
  $('publicar').disabled = true;
  estado('Publicando…');
  try {
    let sha;
    const actual = await fetch(url, { headers: cab, cache: 'no-store' });
    if (actual.ok) {
      const j = await actual.json();
      sha = j.sha;
      let remoto = null;
      try { remoto = JSON.parse(deBase64(j.content)); } catch (e) { /* se reemplaza */ }
      if (remoto && remoto.actualizado !== base && !confirm('Lo publicado cambió desde otro equipo (o no partiste de esa versión). ¿Reemplazarlo con lo que ves acá?')) {
        estado('Publicación cancelada.'); return;
      }
    } else if (actual.status !== 404) throw new Error(actual.status);
    const fecha = new Date().toISOString();
    const r = await fetch(url, { method: 'PUT', headers: cab,
      body: JSON.stringify({ message: 'Actualizar repertorio', content: aBase64(JSON.stringify({ ...d, actualizado: fecha }, null, 1)), sha }) });
    if (!r.ok) throw new Error(r.status);
    d.actualizado = base = fecha; guardar(false);
    estado('✔ Publicado. En 1 o 2 minutos los músicos pueden tocar "Actualizar repertorio".');
  } catch (e) {
    estado('⚠ No se pudo publicar (' + e.message + '). Revisá conexión, usuario, repositorio y clave.');
  } finally { $('publicar').disabled = false; }
};

(async () => {
  const b = leer(BORRADOR);
  let pub = null;
  try { pub = await bajarPublicado(); } catch (e) { /* sin conexión */ }
  // Sin cambios propios pendientes, siempre se parte de lo último publicado
  if (b && validar(b.datos) && (b.sucio || !pub)) {
    base = b.base; usar(b.datos);
    estado(pub && pub.actualizado !== base ? '⚠ Hay una versión publicada más nueva. Usá "Traer lo publicado" antes de editar.' : 'Se recuperó tu borrador.');
  } else if (pub) { base = pub.actualizado; usar(pub); estado('Cargado lo publicado.'); }
  else {
    usar({ formato: 1, actualizado: null, activo: 'r1', canciones: [], repertorios: [{ id: 'r1', nombre: 'Mi repertorio', canciones: [] }] });
    estado('No se encontró repertorio.json. Podés abrir una copia.');
  }
})();
