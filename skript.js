(() => {
  const knapp = document.querySelector('.menyknapp');
  const meny = document.querySelector('.meny');
  const visa = (oppen) => {
    meny.classList.toggle('oppen', oppen);
    knapp.setAttribute('aria-expanded', oppen);
    knapp.textContent = oppen ? 'Stäng' : 'Meny';
  };
  knapp.addEventListener('click', () => visa(!meny.classList.contains('oppen')));
  meny.addEventListener('click', (e) => { if (e.target.closest('a')) visa(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && meny.classList.contains('oppen')) { visa(false); knapp.focus(); }
  });

  const form = document.querySelector('form');
  const svar = document.querySelector('.svar');
  const skicka = form.querySelector('button');
  const FEL = 'Det gick inte att skicka just nu. Ring 0708-722 001 eller mejla info@alexmat.se.';
  const sag = (text) => { svar.hidden = false; svar.textContent = text; };

  // Svar när formuläret skickats utan JavaScript
  const status = new URLSearchParams(location.search).get('svar');
  if (status === 'ok') sag('Tack! Din förfrågan är skickad.');
  if (status === 'fel') sag(FEL);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const till = form.getAttribute('action');
    if (till.startsWith('mailto:')) {
      const f = new FormData(form);
      const brev = `Namn: ${f.get('namn')}\nKontakt: ${f.get('kontakt')}\nPlats: ${f.get('plats') || '-'}\n\n${f.get('meddelande')}`;
      location.href = `${till}?subject=${encodeURIComponent('Offertförfrågan')}&body=${encodeURIComponent(brev)}`;
      sag('Ditt mejlprogram öppnas med förfrågan ifylld. Tryck på skicka där. Händer inget? Ring 0708-722 001 eller mejla info@alexmat.se.');
      return;
    }
    skicka.disabled = true;
    try {
      const r = await fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      const data = await r.json();
      if (data.ok === true) { form.reset(); sag('Tack! Din förfrågan är skickad.'); }
      else sag(data.fel || FEL);
    } catch { sag(FEL); }
    skicka.disabled = false;
  });
})();

// Siktet: glider över det suddiga fotot och gör det skarpt där det är
(() => {
  const hero = document.querySelector('.hero');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Avstånd från siktets viloläge, i procent av bildens bredd och höjd
  const START = { x: -36, y: -6 };
  const STOPP = [{ x: 27, y: -4 }, { x: 0, y: 0 }];
  let nu = { x: 0, y: 0 }, mal = { x: 0, y: 0 }, omgang = 0, klar = false, ram = 0;

  const rita = () => {
    hero.style.setProperty('--dx', nu.x.toFixed(3) + '%');
    hero.style.setProperty('--dy', nu.y.toFixed(3) + '%');
  };
  const vanta = (ms) => new Promise((r) => setTimeout(r, ms));
  const glid = (till, ms, id) => new Promise((r) => {
    const fran = { ...nu }, start = performance.now();
    const steg = (t) => {
      if (id !== omgang) return r();
      const k = Math.min(1, Math.max(0, (t - start) / ms));
      const e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
      nu = { x: fran.x + (till.x - fran.x) * e, y: fran.y + (till.y - fran.y) * e };
      rita();
      k < 1 ? requestAnimationFrame(steg) : r();
    };
    requestAnimationFrame(steg);
  });
  const spela = async () => {
    const id = ++omgang;
    klar = false;
    nu = { ...START };
    rita();
    await vanta(500);
    for (const s of STOPP) {
      if (id !== omgang) return;
      await glid(s, 1700, id);
      await vanta(350);
    }
    if (id === omgang) klar = true;
  };

  // När siktet har stannat följer det musen en bit
  const folj = () => {
    if (!klar) { ram = 0; return; }
    nu.x += (mal.x - nu.x) * .07;
    nu.y += (mal.y - nu.y) * .07;
    rita();
    ram = Math.abs(mal.x - nu.x) + Math.abs(mal.y - nu.y) > .02 ? requestAnimationFrame(folj) : 0;
  };
  const sikta = (x, y) => {
    mal = { x, y };
    if (klar && !ram) ram = requestAnimationFrame(folj);
  };
  hero.addEventListener('pointermove', (e) => {
    if (!klar || e.pointerType !== 'mouse') return;
    const r = hero.getBoundingClientRect();
    sikta(((e.clientX - r.left) / r.width - .5) * 36, ((e.clientY - r.top) / r.height - .5) * 14);
  });

  // På telefonen följer siktet hur man lutar den. Läget när man börjar räknas som mitten
  const knapp = hero.querySelector('.luta');
  let noll = null;
  const grans = (v) => Math.max(-1, Math.min(1, v));
  const luta = (e) => {
    if (e.beta === null || e.gamma === null) return;
    knapp.hidden = true;
    const vinkel = screen.orientation?.angle ?? window.orientation ?? 0;
    const [x, y] = vinkel === 90 ? [e.beta, -e.gamma] : vinkel === 270 || vinkel === -90 ? [-e.beta, e.gamma] : [e.gamma, e.beta];
    if (!klar || !noll || Math.abs(x - noll.x) > 70 || Math.abs(y - noll.y) > 70) { noll = { x, y }; return; }
    // Mitten flyttar sig sakta med, så att siktet inte fastnar i kanten
    noll.x += (x - noll.x) * .004;
    noll.y += (y - noll.y) * .004;
    sikta(grans((x - noll.x) / 22) * 30, grans((y - noll.y) / 22) * 6);
  };
  const lyssna = () => {
    removeEventListener('deviceorientation', luta);
    addEventListener('deviceorientation', luta);
  };
  if (matchMedia('(pointer: coarse)').matches && 'DeviceOrientationEvent' in window) {
    lyssna();
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      // iPhone lämnar ut lutningen först efter ett tryck. Knappen visas bara om inget har kommit
      setTimeout(() => { knapp.hidden = noll !== null; }, 1500);
      knapp.addEventListener('click', async () => {
        try { if (await DeviceOrientationEvent.requestPermission() === 'granted') lyssna(); } catch { /* nekad */ }
        knapp.hidden = true;
      });
    }
  }

  // Spelas när toppen kommer i bild, och igen om man scrollar tillbaka
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) spela(); else { omgang++; klar = false; }
  }).observe(hero);
})();
