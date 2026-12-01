{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a)); // 0..1 entre a e b
  const smooth = t => t * t * (3 - 2 * t);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- FICHA ---------------- */
  const FACTS = [
    ['Área construída', '420 m²'], ['Terreno', '1.800 m²'], ['Suítes', '4'],
    ['Vagas', '6'], ['Piscina', '14 m'], ['Pé-direito', '3,10 m'],
  ];
  $('#facts').innerHTML = FACTS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const tour = $('#tour');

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
  let cq = progressOf(plan);

  const frame = time => {
    if (lenis) lenis.raf(time);
    const tq = progressOf(plan);
    cq += (tq - cq) * k; if (Math.abs(tq - cq) < 1e-4) cq = tq;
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
