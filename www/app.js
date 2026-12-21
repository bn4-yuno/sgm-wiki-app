const $ = s => document.querySelector(s);
const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  view: 'sets',
  character: 'all',
  query: '',
  element: 'all',
  rarity: 'all',
  includeUniversal: true,
  introCharId: null,
  characters: [],
  itemIndex: new Map()
};

const TIER_META = {
  'set-general': {
    tag: '🔴 Set General',
    title: 'Tier Rojo · Set General',
    sub: 'Cualquier variante / Todos los modos'
  },
  'set-unico': {
    tag: '🟡 Set Único',
    title: 'Tier Dorado · Set Único',
    sub: 'Exclusivo de variante'
  },
  'set-especifico': {
    tag: '⚫ Función Específica',
    title: 'Tier Negro · Función Específica',
    sub: 'Utilidad / Brechas'
  }
};

const getCharThumb = c => c.avatar || (c.variants && c.variants[0] && c.variants[0].img) || '';

const intro = $('#intro');
if (!prefersReduced) {
  document.documentElement.classList.add('lock');
  const endIntro = () => {
    intro.classList.add('done');
    document.documentElement.classList.remove('lock');
    requestAnimationFrame(() => $('#hero').classList.add('hero-ready'));
  };
  intro.addEventListener('click', endIntro);
  setTimeout(endIntro, 3600);
} else {
  $('#hero').classList.add('hero-ready');
}

const calcScale = v => {
  const num = parseInt(String(v).replace(/[^0-9]/g, ''), 10) || 60;
  return (Math.min(100, Math.max(25, num)) / 100).toFixed(2);
};

const norm = str => String(str || '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

async function loadData() {
  const indexRes = await fetch('data/characters.json');
  const indexJson = await indexRes.json();

  const chars = await Promise.all(
    indexJson.characters.map(id => fetch(`data/${id}.json`).then(r => r.json()))
  );

  state.characters = chars;

  state.itemIndex.clear();
  chars.forEach(c => {
    (c.sets || []).forEach(s => {
      state.itemIndex.set(`set:${c.id}:${s.id}`, { kind: 'set', char: c, item: s });
    });
    (c.variants || []).forEach(v => {
      state.itemIndex.set(`variant:${c.id}:${v.id}`, { kind: 'variant', char: c, item: v });
    });
  });
}

function renderPicker() {
  const pick = $('#pick');
  const chip = (id, name, av) =>
    `<button class="chip" data-f="${id}" aria-pressed="${state.character === id}">` +
    `<span class="av"${av ? ` style="background-image:url('${av}')"` : ''}>${av ? '' : '💀'}</span>` +
    `<span class="n">${name}</span></button>`;

  pick.innerHTML =
    chip('all', 'Todos', '') +
    state.characters.map(c => chip(c.id, c.name, getCharThumb(c))).join('');
}

function renderRosterEntry() {
  const root = $('#rosterEntry');
  if (!root) return;
  const totalVariants = state.characters.reduce((sum, c) => sum + (c.variants ? c.variants.length : 0), 0);

  root.innerHTML = `
    <div class="roster-head">
      <h2>Personajes disponibles</h2>
      <small>${state.characters.length} luchadores · ${totalVariants} variantes integradas</small>
    </div>
    <div class="roster-grid">
      ${state.characters.map((c, idx) => {
        const thumb = getCharThumb(c);
        const vCount = (c.variants || []).length;
        const sCount = (c.sets || []).length;
        const num = String(idx + 1).padStart(2, '0');
        return `
          <button type="button" class="roster-card roster-enter" data-char="${c.id}" data-char-intro="${c.id}" aria-pressed="${state.character === c.id}" style="--stagger-i:${Math.min(idx, 16)}">
            <div class="roster-card-top">
              <span class="roster-av"${thumb ? ` style="background-image:url('${thumb}')"` : ''}></span>
              <span class="roster-idx">${num}</span>
            </div>
            <strong>${c.name}</strong>
            <small>${vCount} ${vCount === 1 ? 'variante' : 'variantes'}${sCount ? ` · ${sCount} ${sCount === 1 ? 'set' : 'sets'}` : ''}</small>
          </button>`;
      }).join('')}
    </div>`;

  const cards = root.querySelectorAll('.roster-card');
  if (prefersReduced) {
    cards.forEach(c => {
      c.classList.remove('roster-enter');
      c.classList.add('roster-ready');
    });
    return;
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      cards.forEach(c => {
        c.classList.remove('roster-enter');
        c.classList.add('roster-ready');
      });
    });
  });
}

function openCharIntro(charId) {
  const panel = $('#charIntroPanel');
  const c = state.characters.find(x => x.id === charId);
  if (!panel || !c) return;

  state.introCharId = charId;
  panel.dataset.char = charId;
  const thumb = getCharThumb(c);
  const variants = c.variants || [];
  const sets = c.sets || [];

  panel.innerHTML = `
    <div class="char-intro-inner">
      <div class="char-intro-av"${thumb ? ` style="background-image:url('${thumb}')"` : ''}></div>
      <div class="char-intro-copy">
        <h2>${c.name}</h2>
        <p>${variants.length} ${variants.length === 1 ? 'variante integrada' : 'variantes integradas'}${sets.length ? ` · ${sets.length} ${sets.length === 1 ? 'set recomendado' : 'sets recomendados'}` : ' · Sin sets específicos aún'}</p>
      </div>
      <div class="char-intro-actions">
        <button type="button" class="intro-cta-btn" data-flip-to-char="${c.id}">Ver ficha de variantes y sets ↗</button>
        <button type="button" class="intro-close-btn" id="closeCharIntro" aria-label="Cerrar panel de introducción">✕</button>
      </div>
    </div>
    ${variants.length ? `
      <div class="char-intro-strip">
        ${variants.map(v => `
          <button type="button" class="intro-var-pill" data-char="${c.id}" data-variant="${v.id}" data-tier="${v.tier}" data-element="${norm(v.element || 'neutral')}" data-detail-key="variant:${c.id}:${v.id}">
            <img src="${v.img}" width="68" height="92" decoding="async" alt="${v.name}">
            <span>${v.name}</span>
          </button>`).join('')}
      </div>` : ''}`;

  panel.hidden = false;
  panel.classList.remove('panel-leaving');
  if (!prefersReduced) {
    panel.classList.add('panel-entering');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => panel.classList.remove('panel-entering'));
    });
  }
}

function closeCharIntro() {
  const panel = $('#charIntroPanel');
  if (!panel || panel.hidden) return;
  state.introCharId = null;
  if (prefersReduced) {
    panel.hidden = true;
    return;
  }
  panel.classList.add('panel-leaving');
  setTimeout(() => {
    panel.hidden = true;
    panel.classList.remove('panel-leaving');
  }, 280);
}

function transitionToCharSheet(charId) {
  const panel = $('#charIntroPanel');
  const firstRect = panel && !panel.hidden ? panel.getBoundingClientRect() : null;

  state.character = charId;
  renderPicker();
  if (state.view !== 'sets') {
    switchView('sets');
  } else {
    renderActiveView();
  }
  closeCharIntro();

  const target = document.querySelector(`.char[data-c="${charId}"]`);
  if (!target) return;

  if (!prefersReduced && firstRect && firstRect.width > 0) {
    const lastRect = target.getBoundingClientRect();
    const dx = firstRect.left - lastRect.left;
    const dy = firstRect.top - lastRect.top;
    target.style.transition = 'none';
    target.style.opacity = '0.35';
    target.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale3d(.96, .96, 1)`;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        target.style.transition = 'transform .42s cubic-bezier(.16,1,.3,1), opacity .3s ease';
        target.style.opacity = '1';
        target.style.transform = 'translate3d(0, 0, 0) scale3d(1, 1, 1)';
      });
    });
  }
  target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
}

function matchesFacet(values, selected, universalToken) {
  if (selected === 'all') return true;
  if (values.includes(selected)) return true;
  return state.includeUniversal && values.includes(universalToken);
}

function matchesSearch(textParts) {
  const q = norm(state.query.trim());
  if (!q) return true;
  return norm(textParts.join(' ')).includes(q);
}

function triggerStagger(container) {
  const cards = container.querySelectorAll('.card');
  if (prefersReduced) {
    cards.forEach(c => c.classList.add('card-ready'));
    return;
  }
  cards.forEach((card, idx) => {
    card.style.setProperty('--stagger-i', Math.min(idx, 12));
    card.classList.add('card-enter');
  });
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      cards.forEach(card => {
        card.classList.remove('card-enter');
        card.classList.add('card-ready');
      });
    });
  });
}

function renderSetsView() {
  const main = $('#main');
  let visibleSetsCount = 0;
  let visibleVariantsCount = 0;

  const sectionsHtml = state.characters
    .filter(c => state.character === 'all' || c.id === state.character)
    .map((c, cIdx) => {
      const filteredSets = (c.sets || []).filter(x => {
        const elOk = matchesFacet(x.elements, state.element, 'Todos');
        const rarOk = matchesFacet(x.rarities, state.rarity, 'Todas');
        const qOk = matchesSearch([
          c.name, x.title, x.sub, x.desc, x.tag,
          ...(x.variants || []), ...(x.elements || []),
          ...(x.rarities || []), ...(x.modes || []),
          ...x.stats.map(s => `${s[0]} ${s[1]}`)
        ]);
        return elOk && rarOk && qOk;
      });

      const filteredVariants = (c.variants || []).filter(v => {
        const elOk = state.element === 'all' || (v.element ? v.element === state.element : state.includeUniversal);
        const rarOk = state.rarity === 'all' || (v.rarity ? v.rarity === state.rarity : state.includeUniversal);
        const qOk = matchesSearch([c.name, v.name, v.element || '', v.rarity || '', TIER_META[v.tier]?.tag || '']);
        return elOk && rarOk && qOk;
      });

      if (!filteredSets.length && !filteredVariants.length) return '';
      visibleSetsCount += filteredSets.length;
      visibleVariantsCount += filteredVariants.length;
      const charNum = String(cIdx + 1).padStart(2, '0');
      const thumb = getCharThumb(c);

      return `
      <section class="char" data-c="${c.id}" data-char="${c.id}" aria-labelledby="h-${c.id}">
        <div class="char-h">
          <span class="char-idx" aria-hidden="true">${charNum}</span>
          <div class="av"${thumb ? ` style="background-image:url('${thumb}')"` : ''}></div>
          <h2 id="h-${c.id}">${c.name}<small>${filteredSets.length} ${filteredSets.length === 1 ? 'set' : 'sets'} · ${filteredVariants.length} ${filteredVariants.length === 1 ? 'variante' : 'variantes'}</small></h2>
        </div>
        ${filteredSets.length ? `
        <div class="grid">
          ${filteredSets.map((x, sIdx) => {
            const key = `set:${c.id}:${x.id}`;
            const caseNum = `${String(sIdx + 1).padStart(2, '0')} / ${String(filteredSets.length).padStart(2, '0')}`;
            return `
            <article class="card ${x.cType}" data-char="${c.id}" data-tier="${x.cType}" data-element="${norm(x.elements?.[0] || 'neutral')}" data-detail-key="${key}">
              <button class="shot" data-detail-key="${key}" aria-label="Ver detalle de ${c.name}, ${x.title}">
                <img src="${x.img}" width="1100" height="488" decoding="async" alt="Captura del set ${x.title} de ${c.name} con sus atributos">
                <span class="shot-av" style="background-image:url('${thumb}')" aria-hidden="true"></span>
              </button>
              <div class="body">
                <div class="card-top-row">
                  <span class="tag ${x.cType}">${x.tag}</span>
                  <span class="case-idx" aria-hidden="true">CASE ${caseNum}</span>
                </div>
                <div class="meta-pills">
                  <span class="meta-pill">${x.elements.join(' / ')}</span>
                  <span class="meta-pill">${x.rarities.join(' / ')}</span>
                </div>
                <h3>${c.name} · ${x.title}<em>${x.sub}</em></h3>
                <p class="desc">${x.desc}</p>
                ${x.atqNote ? `<div class="atq-note">⚡ Prioriza sumar el mayor ATQ% posible (manteniendo 42%–50% Perfo y ~45% Recarga mín.)</div>` : ''}
                <div class="stats">
                  ${x.stats.map(([l, v, top]) => `
                    <div class="stat${top ? ' top' : ''}">
                      <small>${l}</small>
                      <strong>${v}</strong>
                      <div class="bar"><i style="--p-scale:${calcScale(v)}"></i></div>
                    </div>`).join('')}
                </div>
                <button type="button" class="card-detail-btn" data-detail-key="${key}">Abrir detalle ↗</button>
              </div>
            </article>`;
          }).join('')}
        </div>` : ''}
        ${filteredVariants.length ? `
          <div class="variants-subhead">
            <h3>Variantes integradas</h3>
            <small>${filteredVariants.length} ${filteredVariants.length === 1 ? 'carta' : 'cartas'}</small>
          </div>
          <div class="variants-grid">
            ${filteredVariants.map(v => {
              const vKey = `variant:${c.id}:${v.id}`;
              const tierInfo = TIER_META[v.tier] || TIER_META['set-general'];
              return `
                <article class="variant-card ${v.tier}" data-char="${c.id}" data-variant="${v.id}" data-tier="${v.tier}" data-element="${norm(v.element || 'neutral')}" data-detail-key="${vKey}">
                  <div class="variant-card-media">
                    <img src="${v.img}" width="400" height="533" loading="lazy" decoding="async" alt="${c.name} - ${v.name}">
                  </div>
                  <div class="variant-card-body">
                    <span class="tag ${v.tier}">${tierInfo.tag}</span>
                    <h4>${v.name}</h4>
                  </div>
                </article>`;
            }).join('')}
          </div>` : ''}
      </section>`;
    })
    .join('');

  main.innerHTML = sectionsHtml || `
    <div class="empty-state">
      <strong>Sin resultados</strong>
      No hay sets o variantes que coincidan con los filtros o búsqueda actuales. Prueba limpiando los filtros.
    </div>`;

  $('#filterStatus').textContent = `Mostrando ${visibleSetsCount} ${visibleSetsCount === 1 ? 'set' : 'sets'} y ${visibleVariantsCount} ${visibleVariantsCount === 1 ? 'variante' : 'variantes'}`;
  triggerStagger(main);
  scheduleScrollParallax();
}

function renderTierListView() {
  const container = $('#tierlistView');
  if (!container) return;

  const tiers = ['set-general', 'set-unico', 'set-especifico'];
  const allEntries = [];

  state.characters
    .filter(c => state.character === 'all' || c.id === state.character)
    .forEach(c => {
      (c.variants || []).forEach(v => {
        const elOk = state.element === 'all' || (v.element ? v.element === state.element : state.includeUniversal);
        const rarOk = state.rarity === 'all' || (v.rarity ? v.rarity === state.rarity : state.includeUniversal);
        const qOk = matchesSearch([c.name, v.name, v.element || '', v.rarity || '', TIER_META[v.tier]?.title || '']);
        if (elOk && rarOk && qOk) {
          allEntries.push({ char: c, variant: v });
        }
      });
    });

  const groupsHtml = tiers.map(tierKey => {
    const meta = TIER_META[tierKey];
    const items = allEntries.filter(e => e.variant.tier === tierKey);
    if (!items.length) return '';

    return `
      <section class="tier-group ${tierKey}" aria-label="${meta.title}">
        <div class="tier-group-head">
          <div>
            <span class="tag ${tierKey}">${meta.tag}</span>
            <h3>${meta.title}</h3>
          </div>
          <span class="tier-count">${items.length} ${items.length === 1 ? 'variante' : 'variantes'} · ${meta.sub}</span>
        </div>
        <div class="variants-grid">
          ${items.map(({ char, variant }) => `
            <article class="variant-card ${tierKey}" data-char="${char.id}" data-variant="${variant.id}" data-tier="${tierKey}" data-element="${norm(variant.element || 'neutral')}" data-detail-key="variant:${char.id}:${variant.id}">
              <div class="variant-card-media">
                <img src="${variant.img}" width="400" height="533" loading="lazy" decoding="async" alt="${char.name} - ${variant.name}">
              </div>
              <div class="variant-card-body">
                <span class="tag ${tierKey}">${char.name}</span>
                <h4>${variant.name}</h4>
              </div>
            </article>`).join('')}
        </div>
      </section>`;
  }).join('');

  container.innerHTML = `
    <div class="tierlist-head">
      <div>
        <h2>Tier List Recopilatoria</h2>
        <p>Construida exclusivamente con las variantes integradas desde el mapeo, según jerarquía Rojo (General), Dorado (Único) y Negro (Específico).</p>
      </div>
      <label class="filter-field" style="flex:0 1 220px">
        <span>Filtrar por personaje</span>
        <select id="tierCharFilter" aria-label="Filtrar Tier List por personaje">
          <option value="all"${state.character === 'all' ? ' selected' : ''}>Todos los personajes</option>
          ${state.characters.map(c => `<option value="${c.id}"${state.character === c.id ? ' selected' : ''}>${c.name}</option>`).join('')}
        </select>
      </label>
    </div>
    ${groupsHtml || `<div class="empty-state"><strong>Sin variantes coincidentes</strong>Ajusta el filtro de personaje o búsqueda.</div>`}`;

  const tierSelect = $('#tierCharFilter');
  if (tierSelect) {
    tierSelect.addEventListener('change', e => {
      state.character = e.target.value;
      renderPicker();
      renderActiveView();
    });
  }

  $('#filterStatus').textContent = `Mostrando ${allEntries.length} ${allEntries.length === 1 ? 'variante' : 'variantes'} en Tier List`;
}

function renderActiveView() {
  const isSets = state.view === 'sets';
  const isTier = state.view === 'tierlist';
  $('#main').hidden = !isSets;
  $('#tierlistView').hidden = !isTier;

  if (isSets) {
    renderSetsView();
  } else {
    renderTierListView();
  }
}

/* Parallax por scroll (60-120 FPS con translate3d) */
let parallaxRaf = 0;
function updateScrollParallax() {
  parallaxRaf = 0;
  if (prefersReduced) return;

  const sy = window.scrollY;
  const hero = $('#hero');
  if (hero && sy < 650) {
    hero.querySelectorAll('[data-depth]').forEach(el => {
      const depth = parseFloat(el.dataset.depth) || 0;
      el.style.transform = `translate3d(0, ${(sy * depth).toFixed(1)}px, 0)`;
    });
  }

  const vh = window.innerHeight || 800;
  document.querySelectorAll('.char-h').forEach(head => {
    const r = head.getBoundingClientRect();
    if (r.bottom < -60 || r.top > vh + 60) return;
    const normPos = (r.top / vh) - 0.5;
    head.style.setProperty('--head-py', `${(normPos * -10).toFixed(1)}px`);
  });

  document.querySelectorAll('.shot img').forEach(img => {
    const r = img.getBoundingClientRect();
    if (r.bottom < -40 || r.top > vh + 40) return;
    const normPos = ((r.top + r.height * 0.5) / vh) - 0.5;
    img.style.setProperty('--img-py', `${(normPos * -14).toFixed(1)}px`);
  });
}

function scheduleScrollParallax() {
  if (prefersReduced || parallaxRaf) return;
  parallaxRaf = requestAnimationFrame(updateScrollParallax);
}

/* Pointer/Tilt GPU en tarjetas sin box-shadow en bucle */
let tiltRaf = 0;
let activeTiltCard = null;
let tiltEvent = null;

function applyTilt() {
  tiltRaf = 0;
  if (!activeTiltCard || !tiltEvent || prefersReduced) return;
  const rect = activeTiltCard.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const px = (tiltEvent.clientX - rect.left) / rect.width;
  const py = (tiltEvent.clientY - rect.top) / rect.height;
  const rx = (0.5 - py) * 4.5;
  const ry = (px - 0.5) * 5;
  activeTiltCard.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
  activeTiltCard.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  activeTiltCard.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
  activeTiltCard.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
  activeTiltCard.style.setProperty('--glare', '1');
}

function resetTilt(card) {
  if (!card) return;
  card.classList.remove('tilting');
  card.style.setProperty('--rx', '0deg');
  card.style.setProperty('--ry', '0deg');
  card.style.setProperty('--glare', '0');
}

/* Transición tipo Shared-Element (FLIP) al abrir detalle */
function openDetailModal(key, sourceEl) {
  const entry = state.itemIndex.get(key);
  if (!entry) return;

  const dialog = $('#detailDialog');
  const sheet = $('#detailSheet');
  const media = $('#detailMedia');
  const img = $('#detailImg');
  const body = $('#detailBody');

  const isSet = entry.kind === 'set';
  const isVariant = entry.kind === 'variant';
  const item = entry.item;
  const char = entry.char;
  const thumb = getCharThumb(char);

  if (item.img) {
    media.hidden = false;
    media.classList.remove('zoomed');
    img.src = item.img;
    img.alt = isVariant ? `${char.name} - ${item.name}` : `${char.name}, ${item.title}: ${item.sub}`;
  } else {
    media.hidden = true;
    img.removeAttribute('src');
  }

  if (isVariant) {
    const tierInfo = TIER_META[item.tier] || TIER_META['set-general'];
    const recSet = item.recommendedSetId && (char.sets || []).find(s => s.id === item.recommendedSetId);
    const pills = [item.element, item.rarity].filter(Boolean);

    body.innerHTML = `
      <div class="detail-header">
        ${thumb ? `<div class="detail-av" style="background-image:url('${thumb}')"></div>` : ''}
        <div>
          <span class="tag ${item.tier}">${tierInfo.tag}</span>
          <h2>${char.name} · ${item.name}</h2>
          <div class="detail-sub">${tierInfo.title}</div>
        </div>
      </div>
      ${pills.length ? `<div class="meta-pills">${pills.map(p => `<span class="meta-pill">${p}</span>`).join('')}</div>` : ''}
      ${recSet ? `
        <p class="desc">Set recomendado vinculado: <b>${recSet.title}</b> — ${recSet.desc}</p>
        <div class="stats">
          ${recSet.stats.map(([l, v, top]) => `
            <div class="stat${top ? ' top' : ''}">
              <small>${l}</small>
              <strong>${v}</strong>
              <div class="bar"><i style="--p-scale:${calcScale(v)}"></i></div>
            </div>`).join('')}
        </div>` : `<p class="desc">Variante integrada desde el catálogo oficial de cartas. Sin set específico asignado aún.</p>`}`;
  } else {
    const pills = isSet
      ? [...item.elements, ...item.rarities, ...(item.modes || [])]
      : [item.modeLabel, item.element, item.rarity];

    body.innerHTML = `
      <div class="detail-header">
        ${thumb ? `<div class="detail-av" style="background-image:url('${thumb}')"></div>` : ''}
        <div>
          <span class="tag ${item.cType}">${item.tag}</span>
          <h2>${char.name} · ${item.title}</h2>
          <div class="detail-sub">${isSet ? item.sub : `${item.variant} — ${item.sub}`}</div>
        </div>
      </div>
      <div class="meta-pills">
        ${pills.map(p => `<span class="meta-pill">${p}</span>`).join('')}
      </div>
      <p class="desc">${item.desc}</p>
      ${!isSet && item.moves ? `<div class="moves-list">${item.moves.map(m => `<span class="move-chip">${m}</span>`).join('')}</div>` : ''}
      ${isSet && item.atqNote ? `<div class="atq-note">⚡ Prioriza sumar el mayor ATQ% posible (manteniendo 42%–50% Perfo y ~45% Recarga mín.)</div>` : ''}
      ${!isSet && item.tip ? `<div class="atq-note">💡 ${item.tip}</div>` : ''}
      <div class="stats">
        ${item.stats.map(([l, v, top]) => `
          <div class="stat${top ? ' top' : ''}">
            <small>${l}</small>
            <strong>${v}</strong>
            <div class="bar"><i style="--p-scale:${calcScale(v)}"></i></div>
          </div>`).join('')}
      </div>`;
  }

  const firstRect = sourceEl ? sourceEl.getBoundingClientRect() : null;
  dialog.classList.remove('open');
  dialog.showModal();

  if (!prefersReduced && firstRect && firstRect.width > 0) {
    const lastRect = sheet.getBoundingClientRect();
    const dx = firstRect.left - lastRect.left;
    const dy = firstRect.top - lastRect.top;
    const sx = Math.max(0.25, firstRect.width / lastRect.width);
    const sy = Math.max(0.25, firstRect.height / lastRect.height);

    sheet.style.transition = 'none';
    sheet.style.opacity = '0.45';
    sheet.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale3d(${sx.toFixed(3)}, ${sy.toFixed(3)}, 1)`;

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        dialog.classList.add('open');
        sheet.style.transition = 'transform .36s cubic-bezier(.22, 1, .36, 1), opacity .26s ease';
        sheet.style.opacity = '1';
        sheet.style.transform = 'translate3d(0, 0, 0) scale3d(1, 1, 1)';
      });
    });
  } else {
    sheet.style.transition = 'none';
    sheet.style.opacity = '1';
    sheet.style.transform = 'none';
    dialog.classList.add('open');
  }
}

function closeDetailModal() {
  const dialog = $('#detailDialog');
  const sheet = $('#detailSheet');
  if (!dialog.open) return;

  if (prefersReduced) {
    dialog.classList.remove('open');
    dialog.close();
    return;
  }

  dialog.classList.remove('open');
  sheet.style.transition = 'transform .22s ease, opacity .2s ease';
  sheet.style.opacity = '0';
  sheet.style.transform = 'translate3d(0, 14px, 0) scale3d(.96, .96, 1)';
  setTimeout(() => {
    if (dialog.open) dialog.close();
  }, 210);
}

function bindEvents() {
  $('#tab-sets').addEventListener('click', () => switchView('sets'));
  $('#tab-tierlist').addEventListener('click', () => switchView('tierlist'));

  $('#rosterEntry').addEventListener('click', e => {
    const btn = e.target.closest('[data-char-intro]');
    if (!btn) return;
    openCharIntro(btn.dataset.charIntro);
  });

  $('#charIntroPanel').addEventListener('click', e => {
    if (e.target.closest('#closeCharIntro')) {
      closeCharIntro();
      return;
    }
    const cta = e.target.closest('[data-flip-to-char]');
    if (cta) {
      transitionToCharSheet(cta.dataset.flipToChar);
      return;
    }
    const detailBtn = e.target.closest('[data-detail-key]');
    if (detailBtn) {
      openDetailModal(detailBtn.dataset.detailKey, detailBtn);
    }
  });

  $('#searchInput').addEventListener('input', e => {
    state.query = e.target.value;
    renderActiveView();
  });

  $('#filterElement').addEventListener('change', e => {
    state.element = e.target.value;
    renderActiveView();
  });

  $('#filterRarity').addEventListener('change', e => {
    state.rarity = e.target.value;
    renderActiveView();
  });

  $('#includeUniversal').addEventListener('change', e => {
    state.includeUniversal = e.target.checked;
    renderActiveView();
  });

  $('#resetFilters').addEventListener('click', () => {
    state.character = 'all';
    state.query = '';
    state.element = 'all';
    state.rarity = 'all';
    state.includeUniversal = true;
    $('#searchInput').value = '';
    $('#filterElement').value = 'all';
    $('#filterRarity').value = 'all';
    $('#includeUniversal').checked = true;
    closeCharIntro();
    renderPicker();
    renderActiveView();
  });

  $('#pick').addEventListener('click', e => {
    const btn = e.target.closest('.chip');
    if (!btn) return;
    state.character = btn.dataset.f;
    $('#pick').querySelectorAll('.chip').forEach(x => {
      x.setAttribute('aria-pressed', String(x === btn));
    });
    btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    if (state.character === 'all') {
      closeCharIntro();
    } else {
      openCharIntro(state.character);
    }
    renderActiveView();
  });

  window.addEventListener('scroll', scheduleScrollParallax, { passive: true });
  window.addEventListener('resize', scheduleScrollParallax, { passive: true });

  const handleCardPointerMove = e => {
    const card = e.target.closest('.card');
    if (!card || prefersReduced) return;
    if (activeTiltCard && activeTiltCard !== card) resetTilt(activeTiltCard);
    activeTiltCard = card;
    card.classList.add('tilting');
    tiltEvent = e;
    if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
  };

  const handleCardPointerLeave = e => {
    const card = e.target.closest('.card');
    if (card) resetTilt(card);
    if (activeTiltCard === card) activeTiltCard = null;
  };

  const handleCardClick = e => {
    const trigger = e.target.closest('[data-detail-key]');
    if (!trigger) return;
    const card = trigger.closest('.card, .variant-card') || trigger;
    openDetailModal(trigger.dataset.detailKey, card);
  };

  [$('#main'), $('#tierlistView')].forEach(root => {
    root.addEventListener('pointermove', handleCardPointerMove, { passive: true });
    root.addEventListener('pointerleave', handleCardPointerLeave, true);
    root.addEventListener('pointercancel', handleCardPointerLeave, true);
    root.addEventListener('click', handleCardClick);
  });

  $('#detailMedia').addEventListener('click', () => {
    const media = $('#detailMedia');
    const zoomed = media.classList.toggle('zoomed');
    if (zoomed) {
      media.scrollLeft = (media.scrollWidth - media.clientWidth) / 2;
    }
  });

  $('#detailClose').addEventListener('click', closeDetailModal);
  $('#detailBackdrop').addEventListener('click', closeDetailModal);
  $('#detailDialog').addEventListener('cancel', e => {
    e.preventDefault();
    closeDetailModal();
  });
}

function switchView(view) {
  state.view = view;
  $('#tab-sets').setAttribute('aria-selected', String(view === 'sets'));
  $('#tab-tierlist').setAttribute('aria-selected', String(view === 'tierlist'));
  renderActiveView();
}

(async function init() {
  try {
    await loadData();
    renderRosterEntry();
    renderPicker();
    bindEvents();
    renderActiveView();
  } catch (err) {
    $('#main').innerHTML = `
      <div class="empty-state">
        <strong>Error al cargar los datos locales</strong>
        Asegúrate de abrir la app desde Capacitor o un servidor local (no file://).
      </div>`;
    console.error(err);
  }
})();
