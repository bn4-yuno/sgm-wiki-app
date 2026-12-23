const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};

let db = null;
let actual = null;
let tabActual = 'stats';
let catModo = 'variantes';
let filtroUso = 'Todas';
let filtroRareza = 'Todas';
let filtroChar = 'Todos';
let tierFiltroRol = 'Todas';
let tierFiltroChar = 'Todos';
let tierBusqueda = '';
let busqueda = '';

const ALIASES_ES = {
  'rey de las bestias': 'beast king',
  'conexion espiritual': 'annie',
  'bonita barra': 'bonita barra',
  'rayo azul': 'blue streak',
  'brillo de estrellas': 'star shine',
  'huesped impia': 'unholy host',
  'panico escenico': 'stage fright',
  'diva modificada': 'eliza',
  'caballerosa': 'filia',
  'reino pesado': 'heavy reign',
  'deseo de muerte': 'death wish',
  'marioneta sombria': 'shadow puppet',
  'hilos fantasma': 'phantom threads',
  'imagen dividida': 'splitting image',
  'cortadora de clases': 'class cutter',
  'atrapamoscas': 'fly trap',
  'fuerzas armadas': 'armed forces',
  'arlequin': 'harlequin',
  'bano de sangre': 'bloodbath',
  'momia querida': 'mummy dearest',
  'sobresalir': 'stand out',
  'sal de verano': 'summer salt',
  'preparada': 'primed',
  'protegida': 'sheltered',
  'rosa tenida': 'rose-tinted',
  'ultima esperanza': 'last hope',
  'soldado serafin': 'seraph soldier',
  'chico tranquilo': 'chill guy',
  'fuerza cortante': 'shear force',
  'don pasion': 'don passione',
  'chica materia': 'materia girl',
  'rebelde cosmica': 'cosmic rebel',
  'estrella de rock': 'rock star',
  'caballero oscuro': 'dark might',
  'sepulturera': 'gravedigger',
  'desalmada': 'heartless',
  'megalomana': 'megalomaniac'
};

function normalizarTxt(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function lev(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const v0 = Array.from({ length: b.length + 1 }, (_, i) => i);
  const v1 = new Array(b.length + 1);
  for (let i = 0; i < a.length; i++) {
    v1[0] = i + 1;
    for (let j = 0; j < b.length; j++) {
      const cost = a[i] === b[j] ? 0 : 1;
      v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost);
    }
    for (let j = 0; j <= b.length; j++) v0[j] = v1[j];
  }
  return v0[b.length];
}

function coincideBusqueda(query, textoObjetivo) {
  const q = normalizarTxt(query);
  if (!q) return { ok: true, score: 0 };
  const qAlias = ALIASES_ES[q] || q;
  const hay = normalizarTxt(textoObjetivo);

  if (hay.includes(q) || hay.includes(qAlias)) return { ok: true, score: 0 };

  // Coincidencia por apodos en español (exacto o parcial)
  for (const [es, en] of Object.entries(ALIASES_ES)) {
    if ((es.includes(q) || lev(q, es) <= 2) && hay.includes(en)) {
      return { ok: true, score: 1 };
    }
  }

  // Búsqueda difusa por palabras (tolerancia a errores tipográficos)
  const qTokens = qAlias.split(/\s+/).filter(Boolean);
  const hayTokens = hay.split(/\s+/).filter(w => w.length >= 2);
  let totalScore = 0;
  for (const qt of qTokens) {
    let mejor = 99;
    for (const ht of hayTokens) {
      if (ht.includes(qt)) { mejor = 0; break; }
      const d = lev(qt, ht);
      if (d < mejor) mejor = d;
    }
    const umbral = qt.length <= 4 ? 1 : 2;
    if (mejor > umbral) return { ok: false, score: 99 };
    totalScore += mejor + 2;
  }
  return { ok: true, score: totalScore };
}
let slots = [];
const STORAGE_KEY = 'sgm_saved_builds_v2';

const PLANTILLAS_BASE = {
  'Ofensiva': { nombre: 'Plantilla Base · Ofensiva', stats: [['ATQ %', '+90%', 1], ['Perforación', '+45%', 0], ['Recarga especial', '−40%', 0], ['Daño crít.', '+70%', 0]] },
  'Defensiva': { nombre: 'Plantilla Base · Defensiva', stats: [['PV %', '+100%', 1], ['Defensa', '+50%', 0], ['Resistencia', '+50%', 0]] },
  'Soporte': { nombre: 'Plantilla Base · Soporte', stats: [['PV %', '+80%', 1], ['Recarga especial', '−45%', 0], ['Aumento medidor', '+50%', 0]] },
  'Rift / PvP': { nombre: 'Plantilla Base · Rift / PvP', stats: [['Precisión', '+50%', 1], ['Perforación', '+45%', 0], ['Recarga especial', '−45%', 0], ['Aumento medidor', '+40%', 0]] },
  'Utilidades': { nombre: 'Plantilla Base · Utilidades', stats: [['Recarga especial', '−45%', 1], ['Aumento medidor', '+50%', 0], ['Precisión', '+40%', 0]] },
  'Pendiente': { nombre: 'Plantilla Base · Universal', stats: [['ATQ %', '+75%', 1], ['Perforación', '+40%', 0], ['Recarga especial', '−35%', 0]] }
};

function ir(id) {
  document.body.dataset.vista = id;
  document.querySelectorAll('.vista').forEach(s => s.classList.toggle('activa', s.id === id));
  document.querySelectorAll('nav button').forEach(b => {
    if (b.dataset.ir === id) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (typeof Nucleo !== 'undefined') {
    if (id === 'inicio') Nucleo.viajar('inicio');
    else if (id === 'catalogo') {
      const idx = db ? db.characters.findIndex(c => c.id === filtroChar) : -1;
      Nucleo.viajar(filtroChar === 'Todos' ? 'catalogo-roster' : 'catalogo-variantes', idx, db?.characters?.length || 17);
    } else if (id === 'ficha') Nucleo.viajar('ficha');
    else Nucleo.viajar('calculadora');
  }
}

function abrirVarianteConMeteorito(v, origenEl) {
  if (!v) return;
  if (typeof Nucleo !== 'undefined' && origenEl) {
    Nucleo.meteorito(origenEl, v.imagen, () => {
      cargarFicha(v, 'sets');
      ir('ficha');
    });
  } else {
    cargarFicha(v, 'sets');
    ir('ficha');
  }
}

function renderSatelites(cantidad = 8) {
  if (!db) return;
  const candidatas = db.variantes.filter(v => v.imagen && v.estado === 'Confirmado');
  const pool = [...(candidatas.length ? candidatas : db.variantes)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const elegidas = pool.slice(0, Math.min(8, pool.length));
  if (typeof Nucleo !== 'undefined') {
    Nucleo.iniciarSatelites(elegidas, (v, btnEl) => abrirVarianteConMeteorito(v, btnEl));
  }
}

function renderTierList() {
  if (!db) return;
  const tiers = db.tier_list || [];
  const roles = ['Todos', ...tiers.map(t => t.titulo)];
  renderPills('#tier-filtros-rol', roles, tierFiltroRol === 'Todas' ? 'Todos' : tierFiltroRol, r => {
    tierFiltroRol = r === 'Todos' ? 'Todas' : r;
    renderTierList();
  });

  const sel = $('#tier-filtro-char');
  if (sel && sel.options.length <= 1) {
    sel.append(...db.characters.map(c => el('option', { value: c.id, textContent: c.nombre })));
  }

  const charNombreFiltro = tierFiltroChar === 'Todos'
    ? null
    : db.characters.find(c => c.id === tierFiltroChar)?.nombre?.toLowerCase();

  const tiersMostrar = tierFiltroRol === 'Todas' ? tiers : tiers.filter(t => t.titulo === tierFiltroRol);
  const cont = $('#tierlist-grupos');

  cont.replaceChildren(...tiersMostrar.map(t => {
    const items = t.entries.filter(e => {
      if (charNombreFiltro && e.personaje.toLowerCase() !== charNombreFiltro) return false;
      if (tierBusqueda.trim()) {
        const res = coincideBusqueda(tierBusqueda, `${e.variante_id} ${e.nombre} ${e.personaje} ${e.categoria_uso}`);
        if (!res.ok) return false;
      }
      return true;
    });
    return el('section', { className: 'tier-band' },
      el('div', { className: 'tier-band-head' },
        el('h3', { className: 'tier-band-title', style: `border-left-color:${t.color}`, textContent: t.titulo }),
        el('span', { className: 'mono codigo', textContent: `${items.length}` })
      ),
      items.length
        ? el('div', { className: 'tier-cards-grid' }, ...items.map(item => {
            const vObj = db.variantes.find(v => v.variante_id === item.variante_id) ||
                         db.variantes.find(v => v.nombre.toLowerCase() === item.nombre.toLowerCase());
            const card = el('button', {
              type: 'button',
              className: 'tier-mini-card',
              onclick: () => {
                if (vObj) abrirVarianteConMeteorito(vObj, card);
                else abrirZoom(db.meta.tierlistRef, `${item.nombre} (${item.personaje}) · Pendiente de archivo`);
              }
            },
              el('img', { src: item.imagen, alt: item.nombre, loading: 'lazy', decoding: 'async' }),
              el('b', { textContent: item.nombre }),
              el('span', { className: 'mono', textContent: `${item.personaje} · ${item.variante_id}` })
            );
            return card;
          }))
        : el('p', { className: 'muted', textContent: 'Sin variantes para el personaje seleccionado en este tier.' })
    );
  }));
}

function abrirZoom(src, caption = '') {
  if (!src || src === 'Pendiente') return;
  $('#zoom-img').src = src;
  $('#zoom-cap').textContent = caption;
  $('#zoom-modal').hidden = false;
}

function cerrarZoom() {
  $('#zoom-modal').hidden = true;
  $('#zoom-img').src = '';
}

function renderPills(containerSel, items, current, onSelect) {
  const cont = $(containerSel);
  cont.replaceChildren(...items.map(val => {
    const b = el('button', {
      type: 'button',
      textContent: val,
      onclick: () => onSelect(val)
    });
    b.setAttribute('aria-pressed', String(val === current));
    return b;
  }));
}

function renderCatalogo() {
  if (!db) return;

  const pendList = db.catalogo_sets_pendientes || [];
  document.querySelectorAll('[data-catmodo]').forEach(b => {
    const activo = b.dataset.catmodo === catModo;
    b.setAttribute('aria-pressed', String(activo));
    if (b.dataset.catmodo === 'variantes') b.textContent = `Variantes (${db.variantes.length})`;
    if (b.dataset.catmodo === 'pendientes') b.textContent = `Pendientes (${pendList.length})`;
  });

  $('#cat-vista-variantes').hidden = catModo !== 'variantes';
  $('#cat-vista-pendientes').hidden = catModo !== 'pendientes';

  if (catModo === 'pendientes') {
    $('#pend-sets-count').textContent = `(${pendList.length})`;
    $('#pend-sets-grid').replaceChildren(...pendList.map(s =>
      el('button', {
        type: 'button',
        className: 'pend-set-btn',
        onclick: () => abrirZoom(s.archivo, `${s.id} · ${s.nombre_archivo} (${s.estado})`)
      },
        el('img', { src: s.archivo, alt: s.id, loading: 'lazy' }),
        el('span', { className: 'mono', textContent: s.id }),
        el('span', { textContent: s.personaje_probable })
      )
    ));
    return;
  }

  const usos = ['Todas', ...db.meta.categories, 'Pendiente'];
  const rarezas = ['Todas', ...db.meta.rarities];

  renderPills('#filtros-uso', usos, filtroUso, v => { filtroUso = v; renderCatalogo(); });
  renderPills('#filtros-rareza', rarezas, filtroRareza, v => { filtroRareza = v; renderCatalogo(); });

  $('#roster-count').textContent = `(${db.characters.length})`;
  $('#btn-limpiar-char').hidden = filtroChar === 'Todos';
  $('#roster-grid').replaceChildren(...db.characters.map((c, idx) => {
    const btn = el('button', {
      type: 'button',
      className: 'roster-card',
      onclick: () => {
        filtroChar = (filtroChar === c.id) ? 'Todos' : c.id;
        if (document.body.dataset.vista === 'catalogo' && typeof Nucleo !== 'undefined') {
          Nucleo.viajar(filtroChar === 'Todos' ? 'catalogo-roster' : 'catalogo-variantes', idx, db.characters.length);
        }
        renderCatalogo();
      }
    },
      el('img', { src: c.avatar, alt: c.nombre, loading: 'lazy' }),
      el('span', { textContent: c.nombre })
    );
    btn.setAttribute('aria-pressed', String(filtroChar === c.id));
    return btn;
  }));

  const q = busqueda.trim();
  const rosterBloque = $('#cat-roster-bloque');
  if (rosterBloque) rosterBloque.hidden = q.length > 0;

  const conScore = [];
  for (const v of db.variantes) {
    // Al buscar, se busca de forma global primero sin bloquear por filtroChar previo
    if (!q && filtroChar !== 'Todos' && v.characterId !== filtroChar) continue;
    if (filtroUso !== 'Todas' && v.categoria_uso !== filtroUso) continue;
    if (filtroRareza !== 'Todas' && v.rareza !== filtroRareza) continue;
    if (q) {
      const res = coincideBusqueda(q, `${v.variante_id} ${v.nombre} ${v.personaje} ${v.categoria_uso} ${v.rareza} ${v.elemento}`);
      if (!res.ok) continue;
      conScore.push({ v, score: res.score });
    } else {
      conScore.push({ v, score: 0 });
    }
  }
  if (q) conScore.sort((a, b) => a.score - b.score);
  const filtradas = conScore.map(x => x.v);

  $('#var-count').textContent = `(${filtradas.length})`;
  const vGrid = $('#variantes-grid');
  if (!filtradas.length) {
    vGrid.replaceChildren(el('p', { className: 'muted', textContent: 'Sin variantes para los filtros actuales.' }));
  } else {
    vGrid.replaceChildren(...filtradas.map((v, i) => {
      const esPend = v.estado === 'Pendiente';
      const tieneSet = (v.sets_asignados?.confirmados?.length || 0) > 0;
      const card = el('button', {
        type: 'button',
        className: 'var-card animar-entrada' + (v.fracturada ? ' fracturada' : ''),
        style: `animation-delay:${Math.min(i, 10) * 24}ms`,
        onclick: () => abrirVarianteConMeteorito(v, card)
      },
        el('div', { className: 'var-thumb' },
          el('img', { src: v.imagen, alt: `${v.nombre} (${v.personaje})`, loading: 'lazy', decoding: 'async' })
        ),
        el('div', { className: 'var-body' },
          el('span', { className: 'mono codigo', textContent: `${v.variante_id} // ${v.personaje.toUpperCase()}` }),
          el('b', { textContent: v.nombre }),
          el('div', { className: 'var-badges' },
            el('span', { className: 'badge ' + (esPend ? 'alerta' : 'activo'), textContent: v.categoria_uso }),
            el('span', { className: 'badge', textContent: v.rareza }),
            el('span', { className: 'badge ' + (tieneSet ? 'activo' : 'alerta'), textContent: tieneSet ? 'SET OK' : 'SET PEND' })
          )
        )
      );
      return card;
    }));
  }
}

function parsePct(val) {
  const m = String(val).replace('−', '-').match(/-?\d+/);
  return m ? Math.abs(parseInt(m[0], 10)) : 0;
}

function renderPrioridades(container, prios) {
  if (!prios || !prios.length) {
    container.replaceChildren(el('p', { className: 'muted', textContent: 'Pendiente de mapeo de prioridades.' }));
    return;
  }
  container.replaceChildren(...prios.map(([label, val, isMax]) => {
    const pct = Math.min(100, parsePct(val) || 50);
    return el('div', { className: 'prio-row' },
      el('div', { className: 'prio-head' },
        el('span', { textContent: label }),
        el('span', { className: 'mono codigo', textContent: `Objetivo: ${val}` })
      ),
      el('div', { className: 'prio-bar' },
        el('div', { className: 'prio-fill' + (isMax ? ' max' : ''), style: `width:${pct}%` })
      )
    );
  }));
}

function renderFichaTab(tab) {
  tabActual = tab;
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  const panel = $('#f-panel');
  if (!actual) return;

  if (tab === 'stats') {
    const fuente = actual.set_fuente || 'Pendiente de asignar';
    const esPend = fuente === 'Pendiente de asignar';
    panel.replaceChildren(el('article', { className: 'panel' },
      el('h3', { textContent: 'Origen de Estadísticas' }),
      el('p', {
        className: 'mono ' + (esPend ? 'badge alerta' : 'badge activo'),
        style: 'display:inline-block;margin-top:8px',
        textContent: `Alimentado por: ${fuente}`
      }),
      el('p', { className: 'muted', style: 'margin-top:8px', textContent: `Elemento: ${actual.elemento} · Rareza: ${actual.rareza} · Categoría: ${actual.categoria_uso}` }),
      el('p', { className: 'muted', style: 'margin-top:4px', textContent: `Estado de mapeo: ${actual.estado}` }),
      actual.motivoPendiente ? el('p', { className: 'mono codigo', style: 'margin-top:6px', textContent: `Motivo: ${actual.motivoPendiente}` }) : ''
    ));
  } else if (tab === 'sets') {
    const confIds = actual.sets_asignados?.confirmados || [];
    const pendIds = actual.sets_asignados?.pendientes || [];
    const setsConf = db.sets.filter(s => confIds.includes(s.id));
    const setsPend = (db.catalogo_sets_pendientes || []).filter(p => pendIds.includes(p.id));

    const nodos = [];
    if (setsConf.length) {
      nodos.push(...setsConf.map(s =>
        el('article', { className: 'set-card' },
          el('div', { className: 'set-card-head' },
            s.img && s.img !== 'Pendiente'
              ? el('img', { src: s.img, alt: s.title, onclick: () => abrirZoom(s.img, s.title), style: 'cursor:pointer' })
              : el('span', { className: 'badge alerta', textContent: 'SIN IMG' }),
            el('div', {},
              el('span', { className: 'mono codigo', textContent: s.tag || s.cType }),
              el('h3', { textContent: s.title }),
              el('p', { className: 'muted', textContent: s.sub })
            )
          ),
          el('p', { textContent: s.desc }),
          s.moves?.length ? el('p', { className: 'mono codigo', textContent: `Movimientos: ${s.moves.join(' · ')}` }) : ''
        )
      ));
    } else {
      nodos.push(el('article', { className: 'panel' },
        el('h3', { textContent: 'Sets Confirmados' }),
        el('p', { className: 'muted', style: 'margin-top:6px', textContent: 'Pendiente de asignar: sin set confirmado para esta variante.' })
      ));
    }

    if (setsPend.length) {
      nodos.push(el('h3', { style: 'margin:12px 0 8px', textContent: 'Capturas Pendientes Vinculadas' }));
      nodos.push(el('div', { className: 'pend-sets-grid' }, ...setsPend.map(p =>
        el('button', {
          type: 'button',
          className: 'pend-set-btn',
          onclick: () => abrirZoom(p.archivo, `${p.id} · ${p.nombre_archivo}`)
        },
          el('img', { src: p.archivo, alt: p.id }),
          el('span', { className: 'mono', textContent: p.id })
        )
      )));
    }
    panel.replaceChildren(...nodos);
  } else {
    panel.replaceChildren(el('article', { className: 'panel' },
      el('h3', { textContent: 'Cartel y Notas Tácticas' }),
      el('p', { className: 'muted', style: 'margin-top:6px', textContent: `Cartel: ${actual.cartel || 'Pendiente'}` }),
      el('p', { className: 'muted', style: 'margin-top:6px', textContent: `Habilidad Estrella: ${actual.habilidadEstrella || 'Pendiente'}` }),
      actual.sets_asignados?.notas ? el('p', { className: 'mono codigo', style: 'margin-top:8px', textContent: actual.sets_asignados.notas }) : ''
    ));
  }
}

function cargarFicha(v, tabInicial = null) {
  actual = v;
  const hero = $('.ficha-hero');
  if (hero) {
    hero.classList.remove('ficha-animar');
    void hero.offsetWidth;
    hero.classList.add('ficha-animar');
  }
  $('#f-img').src = v.imagen || './assets/img/logo.jpg';
  $('#f-codigo').textContent = `${v.variante_id} // ${v.personaje.toUpperCase()}`;
  $('#f-nombre').textContent = v.nombre;
  $('#f-atk').textContent = v.stats_base?.atk ?? 'Pendiente';
  $('#f-hp').textContent = v.stats_base?.hp ?? 'Pendiente';
  $('#f-poder').textContent = v.stats_base?.poder_ref ?? 'Pendiente';
  $('#f-estrella').textContent = v.habilidadEstrella || 'Pendiente';

  $('#f-tags').replaceChildren(
    el('span', { className: 'badge ' + (v.estado === 'Pendiente' ? 'alerta' : 'activo'), textContent: v.categoria_uso }),
    el('span', { className: 'badge', textContent: v.rareza }),
    el('span', { className: 'badge', textContent: v.elemento })
  );

  renderPrioridades($('#f-prioridades'), v.prioridades_objetivo);
  renderFichaTab(tabInicial || tabActual);
}

// CALCULADORA
function getPlantillaPorUso(uso) {
  return PLANTILLAS_BASE[uso] || PLANTILLAS_BASE['Pendiente'];
}

function renderCalculadora() {
  if (!db) return;
  const confirmedSets = db.sets.filter(s => s.estado === 'Confirmado');

  $('#calc-slots-badge').textContent = `${slots.length} / ${db.meta.ranurasMaximas} RANURAS`;
  $('#calc-active-info').textContent = actual
    ? `Ficha activa: ${actual.variante_id} · ${actual.nombre} (${actual.set_fuente})`
    : 'Sin ficha activa seleccionada';

  $('#calc-slots').replaceChildren(...slots.map((slot, idx) => {
    const varSel = el('select', {
      'aria-label': `Variante ranura ${idx + 1}`,
      onchange: e => { slots[idx].varCode = e.target.value; renderCalculadora(); }
    },
      el('option', { value: '', textContent: 'Elegir variante (opcional)' }),
      ...db.variantes.map(v => el('option', { value: v.variante_id, textContent: `${v.variante_id} · ${v.nombre} (${v.personaje})`, selected: slot.varCode === v.variante_id }))
    );

    const setSel = el('select', {
      'aria-label': `Paquete/Set ranura ${idx + 1}`,
      onchange: e => { slots[idx].setId = e.target.value; renderCalculadora(); }
    },
      el('option', { value: '', textContent: 'Elegir set confirmado o plantilla base' }),
      ...Object.keys(PLANTILLAS_BASE).map(k => el('option', { value: `BASE:${k}`, textContent: PLANTILLAS_BASE[k].nombre, selected: slot.setId === `BASE:${k}` })),
      ...confirmedSets.map(s => el('option', { value: s.id, textContent: `${s.character} · ${s.title}`, selected: slot.setId === s.id }))
    );

    let statsPreview = '';
    if (slot.setId?.startsWith('BASE:')) {
      const p = PLANTILLAS_BASE[slot.setId.replace('BASE:', '')];
      if (p) statsPreview = p.stats.map(st => `${st[0]} ${st[1]}`).join(' | ');
    } else {
      const chosenSet = confirmedSets.find(s => s.id === slot.setId);
      if (chosenSet) statsPreview = chosenSet.stats.map(st => `${st[0]} ${st[1]}`).join(' | ');
    }

    return el('article', { className: 'panel calc-slot-card' },
      el('div', { className: 'calc-slot-head' },
        el('h3', { textContent: `Ranura ${idx + 1}` }),
        slots.length > 1
          ? el('button', { type: 'button', className: 'btn sec btn-xs', textContent: 'Quitar', onclick: () => { slots.splice(idx, 1); renderCalculadora(); } })
          : ''
      ),
      varSel,
      setSel,
      statsPreview ? el('p', { className: 'mono codigo', textContent: statsPreview }) : ''
    );
  }));

  const totales = {};
  for (const sl of slots) {
    let stList = null;
    if (sl.setId?.startsWith('BASE:')) {
      stList = PLANTILLAS_BASE[sl.setId.replace('BASE:', '')]?.stats || null;
    } else {
      stList = confirmedSets.find(s => s.id === sl.setId)?.stats || null;
    }
    if (!stList) continue;
    for (const [statName, val] of stList) {
      const n = parsePct(val);
      if (n > 0) totales[statName] = (totales[statName] || 0) + n;
    }
  }

  const keys = Object.keys(totales);
  if (!keys.length) {
    $('#calc-totals-grid').replaceChildren(el('p', { className: 'muted', textContent: 'Selecciona un set confirmado o una plantilla base en cualquier ranura.' }));
  } else {
    $('#calc-totals-grid').replaceChildren(...keys.map(k => {
      const v = totales[k];
      const pct = Math.min(100, v);
      return el('div', { className: 'prio-row' },
        el('div', { className: 'prio-head' },
          el('span', { textContent: k }),
          el('span', { className: 'mono codigo', textContent: `${v}%` })
        ),
        el('div', { className: 'prio-bar' },
          el('div', { className: 'prio-fill' + (v >= 100 ? ' max' : ''), style: `width:${pct}%` })
        )
      );
    }));
  }

  renderSavedBuilds();
}

function getSavedBuilds() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
}

function renderSavedBuilds() {
  const list = getSavedBuilds();
  $('#saved-count').textContent = `(${list.length})`;
  const cont = $('#calc-saved-list');
  if (!list.length) {
    cont.replaceChildren(el('p', { className: 'muted', textContent: 'Sin builds guardadas todavía.' }));
    return;
  }
  cont.replaceChildren(...list.map((b, i) =>
    el('div', { className: 'saved-item' },
      el('div', {},
        el('b', { textContent: b.nombre }),
        el('p', { className: 'mono codigo', textContent: `${b.slots.length} ranura(s) · ${b.fecha}` })
      ),
      el('div', { style: 'display:flex;gap:6px' },
        el('button', { type: 'button', className: 'btn sec btn-xs', textContent: 'Cargar', onclick: () => { slots = structuredClone(b.slots); renderCalculadora(); } }),
        el('button', { type: 'button', className: 'btn sec btn-xs', textContent: '✕', onclick: () => {
          const next = getSavedBuilds();
          next.splice(i, 1);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
          renderSavedBuilds();
        } })
      )
    )
  ));
}

async function iniciar() {
  try {
    const res = await fetch('./data/sgm-data.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    db = await res.json();
  } catch (err) {
    $('.inicio-sub').textContent = 'Error cargando ./data/sgm-data.json offline.';
    return;
  }

  slots = [{ varCode: '', setId: '' }];
  renderSatelites(8);
  renderCatalogo();
  renderTierList();
  if (db.variantes.length) cargarFicha(db.variantes[0]);
  renderCalculadora();
}

// Event listeners
document.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', () => ir(b.dataset.ir)));
document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => renderFichaTab(b.dataset.tab)));
document.querySelectorAll('[data-catmodo]').forEach(b => b.addEventListener('click', () => {
  catModo = b.dataset.catmodo;
  renderCatalogo();
}));

$('#buscador').addEventListener('input', e => {
  busqueda = e.target.value;
  renderCatalogo();
});

$('#btn-limpiar-char').addEventListener('click', () => {
  filtroChar = 'Todos';
  if (document.body.dataset.vista === 'catalogo' && typeof Nucleo !== 'undefined') {
    Nucleo.viajar('catalogo-roster');
  }
  renderCatalogo();
});

$('#btn-ver-tierlist').addEventListener('click', () => {
  if (db?.meta?.tierlistRef) abrirZoom(db.meta.tierlistRef, 'Referencia Tier List SGM');
});

$('#btn-tier-img')?.addEventListener('click', () => {
  if (db?.meta?.tierlistRef) abrirZoom(db.meta.tierlistRef, 'Referencia Tier List SGM');
});

$('#tier-filtro-char')?.addEventListener('change', e => {
  tierFiltroChar = e.target.value;
  renderTierList();
});

$('#tier-buscador')?.addEventListener('input', e => {
  tierBusqueda = e.target.value;
  renderTierList();
});

$('#btn-rotar-lote')?.addEventListener('click', () => renderSatelites(8));

$('#btn-pausar-orbita')?.addEventListener('click', e => {
  if (typeof Nucleo === 'undefined') return;
  const pausado = Nucleo.pausar();
  e.target.textContent = pausado ? 'Reanudar órbita' : 'Pausar órbita';
});

$('#f-zoom-btn').addEventListener('click', () => {
  if (actual) abrirZoom(actual.imagen, `${actual.variante_id} · ${actual.nombre} (${actual.personaje})`);
});

$('#zoom-close').addEventListener('click', cerrarZoom);
$('#zoom-modal').addEventListener('click', e => { if (e.target.id === 'zoom-modal') cerrarZoom(); });

$('#btn-cargar-ficha').addEventListener('click', () => {
  if (!actual) return;
  const conf = actual.sets_asignados?.confirmados || [];
  if (conf.length) {
    slots = conf.slice(0, db.meta.ranurasMaximas).map(sid => ({ varCode: actual.variante_id, setId: sid }));
  } else {
    slots = [{ varCode: actual.variante_id, setId: `BASE:${actual.categoria_uso || 'Pendiente'}` }];
  }
  renderCalculadora();
});

$('#btn-plantilla-base').addEventListener('click', () => {
  const uso = actual?.categoria_uso || 'Ofensiva';
  slots = [{ varCode: actual?.variante_id || '', setId: `BASE:${uso}` }];
  renderCalculadora();
});

$('#btn-add-slot').addEventListener('click', () => {
  if (db && slots.length < db.meta.ranurasMaximas) {
    slots.push({ varCode: '', setId: '' });
    renderCalculadora();
  }
});

$('#btn-reiniciar').addEventListener('click', () => {
  slots = [{ varCode: '', setId: '' }];
  renderCalculadora();
});

$('#btn-guardar-build').addEventListener('click', () => {
  const list = getSavedBuilds();
  const num = list.length + 1;
  list.unshift({
    nombre: actual ? `${actual.nombre} #${num}` : `Build #${num}`,
    fecha: new Date().toLocaleDateString('es-MX'),
    slots: structuredClone(slots)
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 20)));
  renderSavedBuilds();
});

iniciar();
