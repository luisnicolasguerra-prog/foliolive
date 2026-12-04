'use strict';
const CLAVE_DATOS = 'foliolive.datos';
function validar(d) {
  if (!d || !Array.isArray(d.canciones) || !Array.isArray(d.repertorios) || !d.repertorios.length) return false;
  return d.canciones.every(c => c && typeof c.id === 'string' && typeof c.titulo === 'string' && typeof c.letra === 'string')
    && d.repertorios.every(r => r && typeof r.id === 'string' && typeof r.nombre === 'string' && Array.isArray(r.canciones));
}
function leer(clave) { try { return JSON.parse(localStorage.getItem(clave)); } catch (e) { return null; } }
function escribir(clave, v) { try { localStorage.setItem(clave, JSON.stringify(v)); return true; } catch (e) { return false; } }
async function bajarPublicado() {
  const control = new AbortController();
  const t = setTimeout(() => control.abort(), 12000);
  try {
    const r = await fetch('repertorio.json?t=' + Date.now(), { cache: 'no-store', signal: control.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    if (!validar(d)) throw new Error('archivo inválido');
    return d;
  } finally { clearTimeout(t); }
}
