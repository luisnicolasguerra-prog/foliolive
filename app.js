'use strict';
const $ = id => document.getElementById(id);
const CLAVE_PREF = 'foliolive.pref';
let datos = null;
const pref = Object.assign({ rep: null, activoVisto: null, cancion: null, sinlista: false, mono: false }, leer(CLAVE_PREF));
let temas = [], indice = 0, reloj;

const guardarPref = () => escribir(CLAVE_PREF, pref);
function aviso(texto) {
  $('aviso').textContent = texto;
  $('aviso').classList.add('ver');
  clearTimeout(reloj);
  reloj = setTimeout(() => $('aviso').classList.remove('ver'), 1400);
}

function cargar(d) {
  datos = d;
  // Si el director cambió el repertorio activo, se muestra ese
  if (d.activo !== pref.activoVisto) { pref.rep = d.activo; pref.activoVisto = d.activo; pref.cancion = null; }
  const rep = d.repertorios.find(r => r.id === pref.rep) || d.repertorios.find(r => r.id === d.activo) || d.repertorios[0];
  pref.rep = rep.id;
  temas = rep.canciones.map(id => d.canciones.find(c => c.id === id)).filter(Boolean);

  $('selRep').replaceChildren(...d.repertorios.map(r => new Option(r.nombre, r.id, false, r.id === rep.id)));
  $('lista').replaceChildren(...temas.map((c, i) => {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c.titulo;
    b.onclick = () => ir(i);
    li.append(b);
    return li;
  }));
  const fecha = d.actualizado ? new Date(d.actualizado).toLocaleString('es-AR') : 'sin fecha';
  $('estado').textContent = 'Versión del repertorio: ' + fecha;
  ir(Math.max(0, temas.findIndex(c => c.id === pref.cancion)));
}

function ir(i) {
  indice = i;
  const c = temas[i];
  pref.cancion = c ? c.id : null;
  guardarPref();
  $('titulo').textContent = c ? c.titulo : 'Repertorio vacío';
  $('sigue').textContent = temas[i + 1] ? 'Sigue: ' + temas[i + 1].titulo : (c ? 'Última canción' : '');
  $('pos').textContent = c ? (i + 1) + '/' + temas.length : '';
  [...$('lista').querySelectorAll('button')].forEach((b, n) => {
    b.setAttribute('aria-current', n === i);
    if (n === i) b.scrollIntoView({ block: 'nearest' });
  });
  dibujar();
}

function mover(paso) {
  if (temas[indice + paso]) { ir(indice + paso); aviso(temas[indice].titulo); }
  else aviso(paso > 0 ? 'Fin del repertorio' : 'Primera canción');
}

function columna(lineas) {
  const col = document.createElement('div');
  for (const l of lineas) {
    const d = document.createElement('div');
    d.textContent = l;
    if (!l.trim()) d.className = 'v';
    col.append(d);
  }
  return col;
}

// Busca la letra más grande con la que la canción entra completa
function ajustar() {
  const caja = $('caja'), letra = $('letra'), est = getComputedStyle(caja);
  const ancho = caja.clientWidth - parseFloat(est.paddingLeft) - parseFloat(est.paddingRight);
  const alto = caja.clientHeight - parseFloat(est.paddingTop) - parseFloat(est.paddingBottom);
  let min = 6, max = 44;
  for (let n = 0; n < 12; n++) {
    const medio = (min + max) / 2;
    letra.style.fontSize = medio + 'px';
    if (letra.offsetWidth <= ancho && letra.offsetHeight <= alto) min = medio; else max = medio;
  }
  letra.style.fontSize = min + 'px';
  return min;
}

function dibujar() {
  const caja = $('caja'), letra = $('letra'), c = temas[indice];
  caja.classList.remove('largo');
  caja.scrollTop = 0;
  const texto = c ? c.letra.replace(/\r/g, '').replace(/\s+$/, '') : '';
  if (!texto) {
    letra.style.fontSize = '17px';
    letra.replaceChildren(columna(c ? ['Sin letra todavía.', 'Cargala en el editor', 'y actualizá.'] : []));
    return;
  }
  const lineas = texto.split('\n');
  letra.replaceChildren(columna(lineas));
  let tam = ajustar(), mejor = [lineas];
  // Dos columnas (celular acostado o tablet) solo si la letra queda más grande
  const cortes = lineas.map((l, i) => l.trim() ? -1 : i).filter(i => i > 0);
  if (cortes.length) {
    const corte = cortes.reduce((a, b) => Math.abs(b - lineas.length / 2) < Math.abs(a - lineas.length / 2) ? b : a);
    const dos = [lineas.slice(0, corte), lineas.slice(corte + 1)];
    letra.replaceChildren(...dos.map(columna));
    const tam2 = ajustar();
    if (tam2 > tam * 1.08) { tam = tam2; mejor = dos; }
  }
  letra.replaceChildren(...mejor.map(columna));
  letra.style.fontSize = tam + 'px';
  // Canción demasiado larga: tamaño mínimo legible y desplazamiento vertical
  if (tam < 11) { letra.replaceChildren(columna(lineas)); letra.style.fontSize = '13px'; caja.classList.add('largo'); }
}

// Deslizar a los costados, en cualquier punto de la letra o del título
let inicio = null;
const zona = document.querySelector('main');
zona.addEventListener('touchstart', e => {
  inicio = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
}, { passive: true });
zona.addEventListener('touchend', e => {
  if (!inicio) return;
  const dx = e.changedTouches[0].clientX - inicio.x, dy = e.changedTouches[0].clientY - inicio.y;
  inicio = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) mover(dx < 0 ? 1 : -1);
}, { passive: true });
zona.addEventListener('touchcancel', () => { inicio = null; });

// Teclado y pedales Bluetooth pasapáginas
document.addEventListener('keydown', e => {
  if ($('menu').open) return;
  if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); mover(1); }
  if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); mover(-1); }
});

// Mantener la pantalla encendida
let candado = null;
async function despierto() {
  if (!('wakeLock' in navigator) || (candado && !candado.released) || document.visibilityState !== 'visible') return;
  try { candado = await navigator.wakeLock.request('screen'); } catch (e) { /* ahorro de batería activado */ }
}
document.addEventListener('visibilitychange', despierto);
document.addEventListener('pointerdown', despierto);

async function actualizar() {
  $('btnActualizar').disabled = true;
  $('estado').textContent = 'Buscando cambios…';
  try {
    const d = await bajarPublicado();
    const igual = JSON.stringify(d) === JSON.stringify(datos);
    if (!escribir(CLAVE_DATOS, d)) throw new Error('sin espacio');
    cargar(d);
    $('estado').textContent = (igual ? 'Ya estaba al día. ' : '¡Actualizado! ') + d.canciones.length + ' canciones guardadas en el teléfono.';
    if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
  } catch (e) {
    $('estado').textContent = 'No se pudo actualizar. Revisá la conexión. Se conserva el repertorio anterior.';
  }
  $('btnActualizar').disabled = false;
}

$('btnMenu').onclick = () => $('menu').showModal();
$('btnCerrar').onclick = () => $('menu').close();
$('btnActualizar').onclick = actualizar;
$('selRep').onchange = e => { pref.rep = e.target.value; pref.cancion = null; cargar(datos); $('menu').close(); };
$('btnLista').onclick = () => {
  // Con la lista oculta, este botón la vuelve a mostrar
  pref.sinlista = !pref.sinlista; guardarPref();
  document.body.classList.toggle('sinlista', pref.sinlista);
  dibujar();
};
$('titulo').onclick = () => { if (pref.sinlista) $('menu').showModal(); };
$('chkMono').onchange = e => { pref.mono = e.target.checked; guardarPref(); document.body.classList.toggle('mono', pref.mono); dibujar(); };
$('btnCompleta').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  $('menu').close();
};
new ResizeObserver(() => { if (datos) dibujar(); }).observe($('caja'));

document.body.classList.toggle('sinlista', pref.sinlista);
document.body.classList.toggle('mono', pref.mono);
$('chkMono').checked = pref.mono;

(async () => {
  const guardado = leer(CLAVE_DATOS);
  // Si ya hay datos guardados, al abrir NO se usa la red
  if (validar(guardado)) cargar(guardado);
  else {
    try { const d = await bajarPublicado(); escribir(CLAVE_DATOS, d); cargar(d); }
    catch (e) { $('titulo').textContent = 'Sin repertorio'; $('sigue').textContent = 'Conectate y tocá Menú → Actualizar'; }
  }
  despierto();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
})();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
