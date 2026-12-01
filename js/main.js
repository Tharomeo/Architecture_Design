{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => t * t * (3 - 2 * t);
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Progresso (0..1) de uma seção alta com conteúdo sticky
  const progressOf = el => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight));
  };

  /* ---------------- TOUR ---------------- */
  const tour = $('#tour'), ext = $('#ext'), rooms = $('#rooms'), track = $('#track');
  const hero = $('#hero'), dots = $$('#dots li'), dotsBox = $('#dots');
  const roomEls = $$('.room');
  const layers = roomEls.map(r => $$('.l', r).map(g => ({ g, d: +g.dataset.d })));
  const caps = roomEls.map(r => $('.cap', r));

  // Enquadramento inicial (depende do formato da tela) e ponto onde a câmera
  // entra: um vidro da sala, só com a luz quente de dentro.
  let FROM;
  const TO = { cx: 575, cy: 590, w: 50 };
  const frameFor = () => {
    const a = innerWidth / innerHeight;
    const w = a < 1 ? 1100 : 1600;
    const h = w / a;
    const roof = a < 1 ? 0.5 : 0.45; // altura da cobertura na tela
    FROM = { cx: 800, cy: 350 + h * (0.5 - roof), w, a };
  };
  frameFor();
  addEventListener('resize', frameFor);

  const drawTour = p => {
    // 1) Zoom na fachada: interpola o viewBox em escala logarítmica
    const z = easeInOut(clamp(p / 0.24));
    const w = FROM.w * Math.pow(TO.w / FROM.w, z);
    const k = clamp(z * 1.4);
    const cx = FROM.cx + (TO.cx - FROM.cx) * k;
    const cy = FROM.cy + (TO.cy - FROM.cy) * k;
    const h = w / FROM.a;
    ext.setAttribute('viewBox', `${cx - w / 2} ${cy - h / 2} ${w} ${h}`);

    // 2) Texto inicial some
    const ho = 1 - clamp(p / 0.06);
    hero.style.opacity = ho;
    hero.style.transform = `translateY(${(1 - ho) * -40}px)`;
    hero.style.visibility = ho <= 0 ? 'hidden' : 'visible';

    // 3) Entrada: o interior aparece por cima da janela
    const enter = smooth(clamp((p - 0.19) / 0.07));
    rooms.style.opacity = enter;
    rooms.style.transform = `scale(${1.18 - 0.18 * enter})`;
    ext.style.visibility = enter >= 1 ? 'hidden' : 'visible';

    // 4) Percurso horizontal pelos cômodos, com pausa em cada um
    const hRaw = clamp((p - 0.27) / 0.66) * (roomEls.length - 1);
    const seg = Math.min(Math.floor(hRaw), roomEls.length - 2);
    const frac = hRaw - seg;
    const x = seg + smooth(clamp((frac - 0.3) / 0.4));
    track.style.transform = `translate3d(${-x * (100 / roomEls.length)}%,0,0)`;

    roomEls.forEach((_, i) => {
      const o = i - x;
      if (Math.abs(o) < 1.6) layers[i].forEach(({ g, d }) => g.setAttribute('transform', `translate(${o * d * 420} 0)`));
      const near = 1 - clamp(Math.abs(o) * 4);
      const show = i === 0 ? near * clamp((p - 0.24) / 0.04) : near;
      caps[i].style.opacity = show;
      caps[i].style.transform = `translateY(${(1 - show) * 24}px)`;
    });

    dotsBox.style.opacity = enter;
    const cur = Math.round(x);
    dots.forEach((d, i) => d.classList.toggle('on', i === cur));
  };

  /* ---------------- PLANTA ---------------- */
  const PLAN = [
    { n: 'Sala de estar', a: 72, r: [40, 40, 480, 320], t: [400, 130] },
    { n: 'Cozinha', a: 34, r: [520, 40, 240, 320], t: [640, 280] },
    { n: 'Área gourmet', a: 48, r: [760, 40, 200, 320], t: [860, 310] },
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
  const strokes = [
    [$$('.walls path'), 0.0, 0.32],
    [$$('.glass path'), 0.22, 0.42],
    [$$('.furn path'), 0.34, 0.62],
  ];

  const drawPlan = q => {
    strokes.forEach(([els, a, b]) => {
      const v = 1 - clamp((q - a) / (b - a));
      els.forEach(e => (e.style.strokeDashoffset = v));
    });
    const step = (0.95 - 0.45) / PLAN.length;
    const active = Math.floor((q - 0.45) / step);
    PLAN.forEach((_, i) => {
      const seen = q >= 0.45 + i * step;
      planTexts[i * 2].classList.toggle('on', seen);
      planTexts[i * 2 + 1].classList.toggle('on', seen);
      planItems[i].classList.toggle('on', seen);
      planRects[i].classList.toggle('on', i === Math.min(active, PLAN.length - 1) && q >= 0.45);
    });
  };

  /* ---------------- LOOP ---------------- */
  const bar = $('#bar');
  let tp = 0, cp = 0, tq = 0, cq = 0;
  const lerp = reduced ? 1 : 0.12;

  const frame = () => {
    tp = progressOf(tour);
    tq = progressOf(plan);
    cp += (tp - cp) * lerp; if (Math.abs(tp - cp) < 1e-4) cp = tp;
    cq += (tq - cq) * lerp; if (Math.abs(tq - cq) < 1e-4) cq = tq;
    drawTour(cp);
    drawPlan(cq);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  /* ---------------- PROJETOS ---------------- */
  const PROJ = [
    { n: 'Casa Ipê', l: 'Itu, SP · 420 m² · 2025', sky: '#C9D9DE', g: '#7E8A62',
      v: [[60, 150, 200, 70, '#F6F4EF'], [110, 220, 260, 60, '#36474C'], [260, 220, 70, 60, '#94643F']] },
    { n: 'Casa Serra', l: 'Campos do Jordão, SP · 310 m² · 2024', sky: '#D6DDD8', g: '#5E6B4E',
      v: [[70, 170, 160, 110, '#3A3631'], [180, 120, 150, 60, '#E3DACA'], [90, 200, 110, 40, '#F0CB8C']] },
    { n: 'Residência Lago', l: 'Atibaia, SP · 520 m² · 2023', sky: '#E7DFCF', g: '#8D9978',
      v: [[40, 190, 320, 90, '#E8E2D6'], [80, 210, 120, 50, '#36474C'], [230, 150, 110, 40, '#9A6A43']] },
  ];
  $('#projects').innerHTML = PROJ.map(p => `
    <article class="proj">
      <svg viewBox="0 0 400 300" aria-hidden="true">
        <rect width="400" height="300" fill="${p.sky}"/>
        <rect y="280" width="400" height="20" fill="${p.g}"/>
        ${p.v.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('')}
        <rect x="30" y="278" width="340" height="4" fill="#D6D1C6"/>
      </svg>
      <div><h3>${p.n}</h3><p>${p.l}</p></div>
    </article>`).join('');

  /* ---------------- FORMULÁRIO ---------------- */
  const form = $('#form'), status = $('#status');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const nome = form.nome.value.trim(), email = form.email.value.trim();
    if (!nome || !/^\S+@\S+\.\S+$/.test(email)) {
      status.textContent = 'Preencha seu nome e um e-mail válido.';
      (nome ? form.email : form.nome).focus();
      return;
    }
    status.textContent = `Obrigada, ${nome.split(' ')[0]}. Este é um site conceitual, então nenhuma mensagem foi enviada.`;
    form.reset();
  });
}
