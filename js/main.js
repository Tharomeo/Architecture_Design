{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a)); // 0..1 entre a e b
  const smooth = t => t * t * (3 - 2 * t);
  const easeIn = t => t * t * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const img = (id, w) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

  /* ---------------- DADOS ---------------- */
  const ROOMS = [
    { n: 'Sala de estar', short: 'Sala', a: '72 m²', id: 'photo-1740446568969-59d25b4802c0',
      t: 'Pé-direito de 3,40 m e um pano de vidro que corre por inteiro. Quando abre, a sala vira varanda.',
      f: ['Piso de cumaru', 'Caixilhos piso-teto', 'Lareira a gás'] },
    { n: 'Cozinha', short: 'Cozinha', a: '34 m²', id: 'photo-1682888813795-192fca4a10d9',
      t: 'Ilha central de 4,80 m: preparo de um lado, conversa do outro. Despensa e lavanderia ficam atrás da marcenaria.',
      f: ['Bancada em quartzito', 'Eletros embutidos', 'Despensa integrada'] },
    { n: 'Suíte master', short: 'Suíte', a: '42 m²', id: 'photo-1600054648630-e10e710825f6',
      t: 'Silenciosa, voltada para o jardim e com closet de 14 m². O banho tem dupla cuba e luz natural.',
      f: ['Closet de 14 m²', 'Banho com dupla cuba', 'Vista para o jardim'] },
    { n: 'Piscina e deck', short: 'Piscina', a: '14 m', id: 'photo-1536745511564-a5fa6e596e7b',
      t: 'Piscina aquecida com borda prainha e deck em madeira, no prolongamento da varanda gourmet.',
      f: ['Aquecimento solar', 'Deck em itaúba', 'Varanda gourmet'] },
  ];
  const CREDITS = [
    ['Sala', 'Jonathan Borba', 'https://unsplash.com/photos/BfMkZhs2El8'],
    ['Cozinha', 'Zac Gudakov', 'https://unsplash.com/photos/tqksyXLp2mI'],
    ['Suíte', 'Unsplash', 'https://unsplash.com/photos/q9QVDa-EPgM'],
    ['Piscina', 'Adheesha Paranagama', 'https://unsplash.com/photos/kOYh8C_xLUQ'],
  ];
  const FACTS = [
    ['Área construída', '420 m²'], ['Terreno', '1.800 m²'], ['Suítes', '4'],
    ['Vagas', '6'], ['Piscina', '14 m'], ['Pé-direito', '3,40 m'],
  ];

  /* ---------------- MONTAGEM ---------------- */
  // Cena 0 é a fachada; as demais são os ambientes, na ordem em que se atravessa a casa.
  const SCENES = [{ n: 'Fachada' }, ...ROOMS];
  // Porta que leva de uma cena à seguinte. A da fachada é a porta real da foto.
  const DOORS = ['photo', 'white', 'wood', 'glass'];

  // Folha da porta na foto da fachada, em fração da imagem (medida em pixels: 220,364 68×149 de 632×628)
  const FACADE = { src: 'assets/fachada.jpg', ar: 632 / 628, L: 220 / 632, T: 364 / 628, W: 68 / 632, H: 149 / 628 };

  $('#scenes').innerHTML = SCENES.map((r, i) => i === 0 ? `
    <figure class="shot facade" id="facade">
      <div class="fwrap" id="fwrap">
        <img class="fimg" src="${FACADE.src}" alt="Fachada da Casa Ipê" fetchpriority="high">
        <div class="fdoor"><div class="fspill"></div><div class="fleaf"></div></div>
      </div>
    </figure>` : `
    <figure class="shot">
      <img src="${img(r.id, 2400)}"
           srcset="${img(r.id, 1200)} 1200w, ${img(r.id, 2400)} 2400w, ${img(r.id, 3200)} 3200w"
           sizes="100vw" alt="${r.n} da Casa Ipê" ${i > 1 ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async">
      ${i ? `<figcaption class="cap">
        <span class="num">${r.a}</span>
        <h3>${r.n}</h3>
        <p>${r.t}</p>
        <ul>${r.f.map(x => `<li>${x}</li>`).join('')}</ul>
      </figcaption>` : ''}
    </figure>`).join('');
  $('#portals').innerHTML = DOORS.slice(1).map(v => `
    <div class="portal v-${v}">
      <div class="wall"></div><div class="floor"></div>
      <div class="hole"><div class="spill"></div><div class="leaf"><i class="handle"></i></div></div>
      <div class="frame"></div>
    </div>`).join('');
  $('#dots').innerHTML = ROOMS.map(r => `<li>${r.short}</li>`).join('');
  $('#facts').innerHTML = FACTS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('#credits').innerHTML = 'Fotos dos ambientes: ' + CREDITS.map(([k, who, url]) => `${k}, <a href="${url}">${who}</a>`).join(' · ') + ', via Unsplash. Fachada: imagem de referência.';

  /* ---------------- TOUR ---------------- */
  const tour = $('#tour'), hero = $('#hero');
  const shots = $$('#scenes .shot'), shotImgs = shots.map(s => $('img', s)), caps = shots.map(s => $('.cap', s));
  // portals[a] é a porta que sai da cena a (a fachada usa a porta da foto)
  const portals = [null, ...$$('#portals .portal').map(el => ({ el, leaf: $('.leaf', el), spill: $('.spill', el) }))];

  /* Fachada: a foto cobre a tela e a câmera anda até a porta, que abre e deixa ver a sala */
  const fwrap = $('#fwrap'), fleaf = $('.fleaf'), fspill = $('.fspill'), facade = $('#facade');
  const { L, T, W, H, ar } = FACADE;
  // posições do vão na máscara e da folha recortada (CSS background-position em %)
  const px = (L / (1 - W)) * 100, py = (T / (1 - H)) * 100;
  const fimg = $('.fimg');
  fimg.style.setProperty('--mx', px + '%'); fimg.style.setProperty('--my', py + '%');
  fimg.style.setProperty('--mw', W * 100 + '%'); fimg.style.setProperty('--mh', H * 100 + '%');
  const fdoor = $('.fdoor');
  Object.assign(fdoor.style, { left: L * 100 + '%', top: T * 100 + '%', width: W * 100 + '%', height: H * 100 + '%' });
  Object.assign(fleaf.style, {
    backgroundImage: `url(${FACADE.src})`,
    backgroundSize: `${100 / W}% ${100 / H}%`,
    backgroundPosition: `${px}% ${py}%`,
  });
  let F = {};
  const layoutFacade = () => {
    const vw = innerWidth, vh = innerHeight;
    const w = Math.max(vw, vh * ar), h = w / ar;
    const dx = (L + W / 2) * w, dy = (T + H / 2) * h;          // centro da porta dentro da foto
    const left = clamp(vw / 2 - dx, vw - w, 0);                // centraliza a porta quando sobra largura
    const top = clamp(vh * 0.58 - dy, vh - h, 0);
    Object.assign(fwrap.style, { width: w + 'px', height: h + 'px' });
    const s1 = (vh * 0.74) / (H * h);                           // porta ocupando ~3/4 da altura
    const sEnd = Math.max(1.25 * vh / (H * h), 1.25 * vw / (W * w));
    F = { vw, vh, w, h, dx, dy, left, top, s1: Math.max(s1, 1), sEnd };
  };
  layoutFacade();
  addEventListener('resize', layoutFacade);
  // s = escala, k = 0..1 quanto a porta já foi levada ao centro da tela
  const placeFacade = (s, k) => {
    const sx = F.left + F.dx + (F.vw / 2 - (F.left + F.dx)) * k;
    const sy = F.top + F.dy + (F.vh / 2 - (F.top + F.dy)) * k;
    fwrap.style.transform = `translate(${sx - F.dx * s}px, ${sy - F.dy * s}px) scale(${s})`;
  };
  const dots = $$('#dots li'), dotsBox = $('#dots');

  // Linha do tempo: parado na fachada → porta → parado na sala → porta → ...
  const TL = [{ k: 'stay', s: 0, len: 0.55 }];
  for (let i = 1; i < SCENES.length; i++) {
    TL.push({ k: 'door', a: i - 1, b: i, len: 1.1 });
    TL.push({ k: 'stay', s: i, len: 0.7 });
  }
  const TOTAL = TL.reduce((n, x) => n + x.len, 0);

  // Escala de uma foto enquanto você está parado nela: aproxima devagar
  const STAY_FROM = 1.0, STAY_TO = 1.06;

  const show = (i, z, scale, filter = 'none', o = 1) => {
    if (!shotImgs[i]) return;
    shots[i].style.visibility = 'visible';
    shots[i].style.zIndex = z;
    shots[i].style.opacity = o;
    shotImgs[i].style.transform = `scale(${scale})`;
    shotImgs[i].style.filter = filter;
  };
  const caption = (i, o, dy = 0) => {
    if (!caps[i]) return;
    caps[i].style.opacity = o;
    caps[i].style.transform = `translateY(${dy}px)`;
  };

  const drawTour = p => {
    // Onde estamos na linha do tempo
    let u = p * TOTAL, seg = TL[TL.length - 1], t = 1;
    for (const x of TL) { if (u <= x.len) { seg = x; t = u / x.len; break; } u -= x.len; }

    shots.forEach(s => (s.style.visibility = 'hidden'));
    caps.forEach(c => c && (c.style.opacity = 0));
    portals.forEach(d => d && (d.el.style.visibility = 'hidden'));

    let room = -1; // ambiente destacado no índice lateral

    if (seg.k === 'stay' && seg.s === 0) {
      facade.style.visibility = 'visible'; facade.style.opacity = 1;
      placeFacade(1 + 0.03 * t, 0);
      fleaf.style.transform = 'none';
    } else if (seg.k === 'door' && seg.a === 0) {
      // A) caminha até a porta  B) a porta da foto abre  C) atravessa
      const k = smooth(range(t, 0, 0.36));
      const open = smooth(range(t, 0.34, 0.66));
      const thru = range(t, 0.62, 1);
      const s = thru > 0 ? F.s1 * Math.pow(F.sEnd / F.s1, easeIn(thru)) : 1 + (F.s1 - 1) * k;
      facade.style.visibility = 'visible';
      facade.style.zIndex = 2;
      facade.style.opacity = 1 - smooth(range(t, 0.86, 1));
      placeFacade(s, k);
      fleaf.style.transform = `rotateY(${open * 100}deg)`;
      fleaf.style.filter = `brightness(${1 - 0.5 * open})`;
      fspill.style.opacity = open;
      show(1, 1, 1.3 - 0.3 * easeOut(thru), `brightness(${0.55 + 0.45 * smooth(range(t, 0.36, 0.95))})`);
      room = thru > 0.5 ? 0 : -1;
    } else if (seg.k === 'stay') {
      const i = seg.s;
      show(i, 1, STAY_FROM + (STAY_TO - STAY_FROM) * t);
      const c = smooth(range(t, 0.02, 0.35));
      caption(i, c, (1 - c) * 30);
      room = i - 1;
    } else {
      const { a, b } = seg, d = portals[a];

      // A) aproximação: a foto atual cresce e desfoca; a parede com a porta fechada surge
      const ap = range(t, 0, 0.3);
      const grow = 0.3 * easeIn(ap);
      if (t < 0.3) show(a, 1, STAY_TO + grow, `blur(${6 * range(t, 0.12, 0.3)}px)`);
      caption(a, 1 - smooth(range(t, 0, 0.1)), -20 * range(t, 0, 0.1));

      // Próximo ambiente surge junto com a parede, então só aparece pelo vão da porta
      const fadeIn = smooth(range(t, 0.04, 0.3));
      const thru = range(t, 0.62, 1);
      show(b, 2, 1.38 - 0.38 * easeOut(thru), `brightness(${0.7 + 0.3 * smooth(range(t, 0.35, 0.9))})`, fadeIn);

      // B) a porta abre
      const open = smooth(range(t, 0.3, 0.64));
      d.leaf.style.transform = DOORS[a] === 'glass'
        ? `translateX(${-open * 103}%)`
        : `rotateY(${open * 98}deg)`;
      d.leaf.style.filter = `brightness(${1 - 0.5 * open})`;
      d.spill.style.opacity = open * (1 - thru);

      // C) atravessa: a parede cresce até sair da tela
      const approach = 0.8 + 0.2 * easeOut(ap) + 0.05 * open;
      const pass = Math.pow(7, easeIn(thru));
      d.el.style.visibility = 'visible';
      d.el.style.opacity = fadeIn * (1 - smooth(range(t, 0.88, 1)));
      d.el.style.transform = `scale(${approach * pass})`;

      room = (t < 0.62 ? a : b) - 1;
    }

    // Texto inicial some ao começar a andar até a porta
    const ho = 1 - smooth(range(p * TOTAL, 0.25, 0.75));
    hero.style.opacity = ho;
    hero.style.transform = `translateY(${(1 - ho) * -50}px)`;
    hero.style.visibility = ho <= 0 ? 'hidden' : 'visible';

    dotsBox.style.opacity = room >= 0 ? 1 : 0;
    dots.forEach((el, i) => el.classList.toggle('on', i === room));
  };

  /* ---------------- PLANTA ---------------- */
  const PLAN = [
    { n: 'Sala de estar', a: 72, r: [40, 40, 480, 320], t: [400, 130] },
    { n: 'Cozinha', a: 34, r: [520, 40, 240, 320], t: [640, 280] },
    { n: 'Gourmet', a: 48, r: [760, 40, 200, 320], t: [860, 310] },
    { n: 'Suíte master', a: 42, r: [40, 360, 380, 240], t: [200, 400] },
    { n: 'Banho', a: 16, r: [420, 360, 140, 240], t: [490, 480] },
    { n: 'Closet', a: 14, r: [560, 360, 200, 240], t: [660, 450] },
    { n: 'Entrada', a: 28, r: [760, 360, 200, 240], t: [860, 470] },
  ];
  const plan = $('#planta');
  $('#planRooms').innerHTML = PLAN.map(({ r }) => `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}"/>`).join('');
  $('#planLabels').innerHTML = PLAN.map(({ n, a, t }) =>
    `<text x="${t[0]}" y="${t[1]}" text-anchor="middle">${n}</text><text class="a" x="${t[0]}" y="${t[1] + 26}" text-anchor="middle">${a} m²</text>`).join('');
  $('#areas').innerHTML = PLAN.map(({ n, a }) => `<li><span>${n}</span><b>${a} m²</b></li>`).join('');
  const planRects = $$('#planRooms rect'), planTexts = $$('#planLabels text'), planItems = $$('#areas li');
  const strokes = [[$$('.walls path'), 0, 0.32], [$$('.glass path'), 0.22, 0.42], [$$('.furn path'), 0.34, 0.62]];

  const drawPlan = q => {
    strokes.forEach(([els, a, b]) => {
      const v = 1 - smooth(range(q, a, b));
      els.forEach(e => (e.style.strokeDashoffset = v));
    });
    const step = (0.95 - 0.45) / PLAN.length;
    const active = Math.min(Math.floor((q - 0.45) / step), PLAN.length - 1);
    PLAN.forEach((_, i) => {
      const seen = q >= 0.45 + i * step;
      planTexts[i * 2].classList.toggle('on', seen);
      planTexts[i * 2 + 1].classList.toggle('on', seen);
      planItems[i].classList.toggle('on', seen);
      planRects[i].classList.toggle('on', q >= 0.45 && i === active);
    });
  };

  /* ---------------- ROLAGEM SUAVE ---------------- */
  // Lenis dá inércia à roda do mouse; sem ele (ou com movimento reduzido), a rolagem é nativa.
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ lerp: 0.07, wheelMultiplier: 0.85, smoothWheel: true });
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const el = document.querySelector(a.getAttribute('href'));
    if (!el || !lenis) return;
    e.preventDefault();
    lenis.scrollTo(el, { duration: 2.2 });
  }));

  /* ---------------- LOOP ---------------- */
  const nav = $('#nav'), bar = $('#bar');
  const progressOf = el => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight));
  };
  // Sem Lenis, suaviza aqui mesmo para não ficar travado na roda do mouse
  const k = reduced || lenis ? 1 : 0.1;
  let cp = progressOf(tour), cq = progressOf(plan);

  const frame = time => {
    if (lenis) lenis.raf(time);
    const tp = progressOf(tour), tq = progressOf(plan);
    cp += (tp - cp) * k; if (Math.abs(tp - cp) < 1e-4) cp = tp;
    cq += (tq - cq) * k; if (Math.abs(tq - cq) < 1e-4) cq = tq;
    drawTour(cp);
    drawPlan(cq);
    nav.classList.toggle('solid', tour.getBoundingClientRect().bottom < 80);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  /* ---------------- FORMULÁRIO ---------------- */
  const form = $('#form'), status = $('#status');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const nome = form.nome.value.trim(), tel = form.tel.value.replace(/\D/g, '');
    if (!nome || tel.length < 10) {
      status.textContent = 'Preencha seu nome e um telefone com DDD.';
      (nome ? form.tel : form.nome).focus();
      return;
    }
    status.textContent = `Obrigada, ${nome.split(' ')[0]}. Este é um site conceitual, então nenhum pedido foi enviado.`;
    form.reset();
  });
}
