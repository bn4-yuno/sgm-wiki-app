// Núcleo/Planeta Tierra fracturado + 2 Órbitas en X (8 satélites 3D) + Asteroides (máx. 2) + Meteorito.
const Nucleo = (() => {
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const escena = document.getElementById('escena');
  const astLayer = document.getElementById('asteroides');
  const metLayer = document.getElementById('meteorito-fx');
  const mainEl = document.querySelector('main');

  const girar = (sel, seg, de, a) => [...document.querySelectorAll(sel)].map(el =>
    el.animate([{ transform: de }, { transform: a }], { duration: seg * 1000, iterations: Infinity })
  );
  const vuelta = (extra = '') => [`${extra} rotate(0deg)`, `${extra} rotate(360deg)`];

  const anims = reducido ? [] : [
    ...girar('.superficie', 26, ...vuelta()),
    ...girar('.refraccion', 12, 'rotate(360deg)', 'rotate(0deg)'),
    ...girar('.reticula', 90, ...vuelta()),
    ...girar('.esquirlas', 48, ...vuelta())
  ];

  const planos = [...document.querySelectorAll('.plano')];
  let x = 0, y = 0, tx = 0, ty = 0, rafParallax = 0, fuerza = 1, ultimoParallax = 0;
  let boostTimer = 0;
  let pausado = false;
  let etapaActual = 'inicio';

  // Satélites en 2 órbitas cruzadas en X (+32° y -32°)
  let satNodes = [];
  let satRaf = 0;
  let satUltimo = 0;
  let satFase = 0;

  // Asteroides (máximo 2 simultáneos)
  let astTimer = 0;
  let astActivos = 0;
  let satPool = [];

  function pasoParallax(t) {
    const k = 1 - Math.exp(-Math.min(t - ultimoParallax, 50) / 120);
    ultimoParallax = t;
    x += (tx - x) * k;
    y += (ty - y) * k;
    for (const p of planos) {
      p.style.transform = `translate3d(${x * p.dataset.p * fuerza}px, ${y * p.dataset.p * fuerza}px, 0)`;
    }
    rafParallax = (Math.abs(tx - x) + Math.abs(ty - y) > 0.002) ? requestAnimationFrame(pasoParallax) : 0;
  }

  const moverParallax = () => {
    if (!rafParallax && !reducido && !pausado) {
      ultimoParallax = performance.now();
      rafParallax = requestAnimationFrame(pasoParallax);
    }
  };

  addEventListener('pointermove', e => {
    if (fuerza < 0.8 || pausado) return;
    tx = e.clientX / innerWidth - 0.5;
    ty = e.clientY / innerHeight - 0.5;
    moverParallax();
  }, { passive: true });

  addEventListener('pointerup', () => { tx = ty = 0; moverParallax(); });
  addEventListener('pointercancel', () => { tx = ty = 0; moverParallax(); });

  function aplicarVelocidad(rate) {
    if (reducido) return;
    const eff = pausado ? 0 : rate;
    anims.forEach(a => a.updatePlaybackRate(eff));
  }

  function impulsoInercia(rate = 2.6, baseRate = 0.4, ms = 420) {
    if (reducido || pausado) return;
    clearTimeout(boostTimer);
    aplicarVelocidad(rate);
    boostTimer = setTimeout(() => aplicarVelocidad(baseRate), ms);
  }

  function renderSatFrame(t) {
    if (pausado || document.hidden || etapaActual !== 'inicio') {
      satRaf = 0;
      return;
    }
    const dt = Math.min((t - satUltimo) / 1000, 0.05);
    satUltimo = t;
    satFase += dt * 0.48;

    const w = escena ? escena.clientWidth : 340;
    const rx = w * 0.47;
    const ry = w * 0.22;

    for (let i = 0; i < satNodes.length; i++) {
      const s = satNodes[i];
      const ang = satFase * s.dir + s.offset;
      const lx = Math.cos(ang) * rx;
      const ly = Math.sin(ang) * ry;
      const z = Math.sin(ang); // -1 detrás, +1 delante

      // Rotación del plano orbital (+32° o -32° para formar la X)
      const px = lx * s.cosTilt - ly * s.sinTilt;
      const py = lx * s.sinTilt + ly * s.cosTilt;

      const sc = 0.78 + 0.28 * ((z + 1) * 0.5);
      const op = z < 0 ? 0.36 + 0.35 * (z + 1) : 1;

      s.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
      s.el.style.opacity = op.toFixed(2);
      s.el.style.zIndex = z >= 0 ? '4' : '1';
    }

    satRaf = requestAnimationFrame(renderSatFrame);
  }

  function iniciarLoopSatelites() {
    if (reducido || pausado || etapaActual !== 'inicio' || !satNodes.length) return;
    if (!satRaf) {
      satUltimo = performance.now();
      satRaf = requestAnimationFrame(renderSatFrame);
    }
  }

  function detenerAsteroides() {
    clearTimeout(astTimer);
    astTimer = 0;
    if (astLayer) astLayer.replaceChildren();
    astActivos = 0;
  }

  function lanzarAsteroide() {
    if (reducido || pausado || document.hidden || etapaActual !== 'inicio') return;
    if (!astLayer || !satPool.length || astActivos >= 2) {
      astTimer = setTimeout(lanzarAsteroide, 3200);
      return;
    }

    const v = satPool[Math.floor(Math.random() * satPool.length)];
    const deIzq = Math.random() > 0.5;
    const escalas = [1.0, 1.35, 1.75]; // pequeño (actual), mediano, grande
    const astScale = escalas[Math.floor(Math.random() * escalas.length)];
    const startX = deIzq ? -115 : innerWidth + 115;
    const midX = innerWidth * (0.45 + Math.random() * 0.1);
    const endX = deIzq ? innerWidth + 125 : -125;
    const startY = 55 + Math.random() * (innerHeight * 0.4);
    const midY = startY + (Math.random() * 80 - 40);
    const endY = startY + (Math.random() * 160 - 80);

    const wrap = document.createElement('div');
    wrap.className = 'asteroide-wrap';
    wrap.innerHTML = `<div class="estela"></div><div class="estela interna"></div><div class="asteroide-card"><img src="${v.imagen}" alt="" loading="lazy" decoding="async"></div>`;

    // Partículas ligeras de fuego y brasas en estela
    for (let i = 0; i < 6; i++) {
      const p = document.createElement('i');
      p.className = 'particula' + (i % 2 === 0 ? ' brasa' : '');
      p.style.left = `${-10 - i * 10}px`;
      p.style.top = `${14 + ((i % 3) - 1) * 10}px`;
      wrap.appendChild(p);
      p.animate(
        [
          { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 0.95 },
          { transform: `translate3d(${-18 - i * 4}px, ${(i % 2 === 0 ? -8 : 8)}px, 0) scale(0.3)`, opacity: 0 }
        ],
        { duration: 650 + i * 90, iterations: Infinity, easing: 'ease-out' }
      );
    }

    astLayer.appendChild(wrap);
    astActivos++;

    const anim = wrap.animate(
      [
        { transform: `translate3d(${startX}px, ${startY}px, 0) rotate(${deIzq ? -18 : 18}deg) scale(${(0.85 * astScale).toFixed(2)})`, opacity: 0 },
        { opacity: 0.95, offset: 0.14 },
        { transform: `translate3d(${midX}px, ${midY}px, 0) rotate(${deIzq ? 4 : -4}deg) scale(${(0.95 * astScale).toFixed(2)})`, opacity: 1, offset: 0.52 },
        { opacity: 0.92, offset: 0.86 },
        { transform: `translate3d(${endX}px, ${endY}px, 0) rotate(${deIzq ? 24 : -24}deg) scale(${(0.75 * astScale).toFixed(2)})`, opacity: 0 }
      ],
      { duration: 2500 + Math.random() * 900, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' }
    );

    anim.onfinish = () => {
      wrap.remove();
      astActivos = Math.max(0, astActivos - 1);
    };

    astTimer = setTimeout(lanzarAsteroide, 3400 + Math.random() * 2400);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      detenerAsteroides();
      satRaf = 0;
    } else if (etapaActual === 'inicio' && !pausado) {
      iniciarLoopSatelites();
      astTimer = setTimeout(lanzarAsteroide, 1800);
    }
  });

  return {
    iniciarSatelites(variantes, onSelect) {
      const cont = document.getElementById('satelites-orbita');
      if (!cont) return;
      satPool = variantes || [];
      satNodes = [];
      cont.replaceChildren();

      const lote = satPool.slice(0, 8);
      lote.forEach((v, i) => {
        const ring = i < 4 ? 0 : 1;
        const idxInRing = i % 4;
        const tiltRad = (ring === 0 ? 32 : -32) * (Math.PI / 180);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sat-card';
        btn.title = `${v.nombre} (${v.personaje})`;
        btn.innerHTML = `<img src="${v.imagen}" alt="${v.nombre}" decoding="async"><span class="mono">${v.variante_id}</span>`;
        btn.onclick = () => onSelect(v, btn);
        cont.appendChild(btn);

        satNodes.push({
          el: btn,
          offset: (idxInRing / 4) * Math.PI * 2 + (ring * Math.PI / 4),
          dir: ring === 0 ? 1 : -1,
          cosTilt: Math.cos(tiltRad),
          sinTilt: Math.sin(tiltRad)
        });
      });

      // Posición inicial inmediata (incluso si prefers-reduced-motion)
      if (satNodes.length) {
        const prevPausado = pausado;
        pausado = false;
        const w = escena ? escena.clientWidth : 340;
        const rx = w * 0.47, ry = w * 0.22;
        satNodes.forEach(s => {
          const ang = s.offset;
          const lx = Math.cos(ang) * rx, ly = Math.sin(ang) * ry, z = Math.sin(ang);
          const px = lx * s.cosTilt - ly * s.sinTilt, py = lx * s.sinTilt + ly * s.cosTilt;
          s.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${(0.78 + 0.28 * ((z + 1) * 0.5)).toFixed(3)})`;
          s.el.style.opacity = (z < 0 ? 0.36 + 0.35 * (z + 1) : 1).toFixed(2);
          s.el.style.zIndex = z >= 0 ? '4' : '1';
        });
        pausado = prevPausado;
      }

      iniciarLoopSatelites();
      detenerAsteroides();
      if (etapaActual === 'inicio' && !pausado && !reducido) {
        astTimer = setTimeout(lanzarAsteroide, 1600);
      }
    },

    pausar(toggle) {
      pausado = typeof toggle === 'boolean' ? toggle : !pausado;
      aplicarVelocidad(pausado ? 0 : 1);
      if (pausado) {
        detenerAsteroides();
      } else if (etapaActual === 'inicio') {
        iniciarLoopSatelites();
        astTimer = setTimeout(lanzarAsteroide, 1400);
      }
      return pausado;
    },

    meteorito(origenEl, imgSrc, onImpact) {
      if (reducido || !metLayer || !origenEl) {
        onImpact();
        return;
      }
      const rect = origenEl.getBoundingClientRect();
      const clon = document.createElement('div');
      clon.className = 'asteroide-wrap';
      clon.style.position = 'fixed';
      clon.style.left = `${rect.left}px`;
      clon.style.top = `${rect.top}px`;
      clon.style.width = `${Math.max(66, Math.min(rect.width, 118))}px`;
      clon.style.zIndex = '40';
      clon.innerHTML = `<div class="estela"></div><div class="estela interna"></div><div class="asteroide-card" style="width:100%"><img src="${imgSrc}" alt=""></div>`;

      for (let i = 0; i < 6; i++) {
        const p = document.createElement('i');
        p.className = 'particula' + (i % 2 === 0 ? ' brasa' : '');
        p.style.left = `${-8 - i * 9}px`;
        p.style.top = `${16 + ((i % 3) - 1) * 10}px`;
        clon.appendChild(p);
      }

      metLayer.replaceChildren(clon);

      const cx = innerWidth / 2 - rect.left - 42;
      const cy = innerHeight / 2 - rect.top - 42;

      // 1. Retroceso limpio + oscurecimiento progresivo -> 2. Ráfaga de meteorito -> 3. Impacto
      const anim = clon.animate(
        [
          { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1, filter: 'brightness(1)' },
          { transform: 'translate3d(-14px, 12px, 0) scale(0.86) rotate(4deg)', opacity: 0.72, filter: 'brightness(0.52)', offset: 0.26 },
          { transform: `translate3d(${cx * 0.55}px, ${cy * 0.55}px, 0) scale(1.08) rotate(-6deg)`, opacity: 0.96, filter: 'brightness(1.1)', offset: 0.62 },
          { transform: `translate3d(${cx}px, ${cy}px, 0) scale(1.32) rotate(-10deg)`, opacity: 1, filter: 'brightness(1.35)', offset: 0.88 },
          { transform: `translate3d(${cx}px, ${cy}px, 0) scale(1.55)`, opacity: 0, filter: 'brightness(1.6)' }
        ],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );

      anim.onfinish = () => {
        clon.remove();
        const flash = document.createElement('div');
        flash.className = 'impacto-flash';
        metLayer.appendChild(flash);
        const fAnim = flash.animate(
          [{ opacity: 0.95, transform: 'scale(0.95)' }, { opacity: 0, transform: 'scale(1.08)' }],
          { duration: 240, easing: 'ease-out' }
        );
        fAnim.onfinish = () => flash.remove();

        if (mainEl) {
          mainEl.classList.remove('impacto-shake');
          void mainEl.offsetWidth;
          mainEl.classList.add('impacto-shake');
        }
        onImpact();
      };
    },

    viajar(etapa, sectorIdx = -1, totalSectores = 17) {
      etapaActual = etapa;
      document.body.dataset.orbita = etapa;
      if (!escena) return;

      let sx = 0, sy = 0, sc = 1, op = 1, baseRate = 1;

      if (etapa === 'inicio') {
        fuerza = 1;
        sx = 0; sy = 0; sc = 1; op = 1; baseRate = 1;
        iniciarLoopSatelites();
        if (!pausado && !reducido && !astTimer) astTimer = setTimeout(lanzarAsteroide, 1800);
      } else {
        detenerAsteroides();
        if (etapa === 'catalogo-roster') {
          fuerza = 0.35; sx = 0; sy = -14; sc = 0.85; op = 0.22; baseRate = 0.45;
        } else if (etapa === 'catalogo-variantes') {
          fuerza = 0.2;
          const ang = sectorIdx >= 0 ? (sectorIdx / Math.max(1, totalSectores)) * Math.PI * 2 : 0.4;
          sx = Math.round(Math.cos(ang) * 14 + 10);
          sy = Math.round(Math.sin(ang) * 8 - 14);
          sc = 0.72; op = 0.16; baseRate = 0.35;
          impulsoInercia(2.4, baseRate, 400);
        } else if (etapa === 'ficha') {
          fuerza = 0.15; sx = -20; sy = -12; sc = 0.65; op = 0.12; baseRate = 0.25;
          impulsoInercia(2.0, baseRate, 340);
        } else {
          fuerza = 0.15; sx = 20; sy = -12; sc = 0.7; op = 0.1; baseRate = 0.2;
        }
      }

      tx = 0; ty = 0;
      moverParallax();
      escena.style.opacity = String(op);
      escena.style.transform = `translate3d(${sx}%, ${sy}%, 0) scale(${sc})`;
      if (!reducido && etapa !== 'catalogo-variantes' && etapa !== 'ficha') {
        aplicarVelocidad(baseRate);
      }
    }
  };
})();

// Fondo negro con partículas sutiles reactivas al toque / puntero
(() => {
  const canvas = document.getElementById('fondo-particulas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colores = ['#2EA8E5', '#D4A437', '#EFE5C4'];
  let w = 0, h = 0, dpr = 1;
  let px = -999, py = -999, glow = 0, raf = 0;

  const pts = Array.from({ length: 38 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.00018,
    vy: (Math.random() - 0.5) * 0.00018,
    r: 1 + (i % 3) * 0.55,
    c: colores[i % colores.length],
    a: 0.16 + (i % 4) * 0.07
  }));

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function frame() {
    ctx.clearRect(0, 0, w, h);

    if (glow > 0.01) {
      const grad = ctx.createRadialGradient(px, py, 0, px, py, 145);
      grad.addColorStop(0, `rgba(46, 168, 229, ${(0.22 * glow).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(212, 164, 55, ${(0.08 * glow).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(6, 8, 15, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(px - 145, py - 145, 290, 290);
      glow *= 0.94;
    }

    for (const p of pts) {
      if (!reducido) {
        p.x = (p.x + p.vx + 1) % 1;
        p.y = (p.y + p.vy + 1) % 1;
      }
      const sx = p.x * w;
      const sy = p.y * h;
      let boost = 0;
      if (glow > 0.02) {
        const dx = sx - px;
        const dy = sy - py;
        const distSq = dx * dx + dy * dy;
        if (distSq < 19600) { // 140px
          boost = (1 - Math.sqrt(distSq) / 140) * glow;
        }
      }
      ctx.globalAlpha = Math.min(1, p.a + boost * 0.72);
      ctx.fillStyle = boost > 0.35 ? '#EFE5C4' : p.c;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r + boost * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!reducido && !document.hidden) {
      raf = requestAnimationFrame(frame);
    } else {
      raf = 0;
    }
  }

  function activarHalo(e) {
    px = e.clientX;
    py = e.clientY;
    glow = 1;
    if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointerdown', activarHalo, { passive: true });
  window.addEventListener('pointermove', activarHalo, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !reducido && !raf) raf = requestAnimationFrame(frame);
  });

  if (reducido) frame();
  else raf = requestAnimationFrame(frame);
})();
