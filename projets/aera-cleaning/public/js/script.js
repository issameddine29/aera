'use strict';

/* ════════════════════════════════════════════════════
   ÆRĀ Cleaning — script.js FULLPAGE ACTIVÉ
   Scroll natif désactivé sur desktop
   Navigation section par section forcée
════════════════════════════════════════════════════ */

/* ══ CANVAS HERO ══ */
(function(){
  const cv=document.getElementById('heroCanvas');
  if(!cv)return;
  const ctx=cv.getContext('2d');
  let W,H,pts,raf;
  const R=26,G=86,B=219;
  const resize=()=>{W=cv.width=cv.offsetWidth;H=cv.height=cv.offsetHeight;};
  const rnd=(a,b)=>Math.random()*(b-a)+a;
  class P{init(){this.x=rnd(0,W);this.y=rnd(0,H);this.vx=rnd(-.2,.2);this.vy=rnd(-.3,-.05);this.r=rnd(.8,2);this.a=rnd(.15,.5);this.l=1;this.d=rnd(.001,.002);}constructor(){this.init();}tick(){this.x+=this.vx;this.y+=this.vy;this.l-=this.d;if(this.l<=0||this.y<-8)this.init();}draw(){ctx.beginPath();ctx.arc(this.x,this.y,this.r,0,6.283);ctx.fillStyle=`rgba(${R},${G},${B},${(this.a*this.l).toFixed(3)})`;ctx.fill();}}
  function frame(){ctx.clearRect(0,0,W,H);for(let i=0;i<pts.length-1;i+=2)for(let j=i+1;j<Math.min(i+5,pts.length);j++){const dx=pts[i].x-pts[j].x,dy=pts[i].y-pts[j].y,d2=dx*dx+dy*dy;if(d2<6400){ctx.strokeStyle=`rgba(${R},${G},${B},${(.025*(1-Math.sqrt(d2)/80)).toFixed(3)})`;ctx.lineWidth=.3;ctx.beginPath();ctx.moveTo(pts[i].x,pts[i].y);ctx.lineTo(pts[j].x,pts[j].y);ctx.stroke();}}pts.forEach(p=>{p.tick();p.draw();});raf=requestAnimationFrame(frame);}
  function boot(){resize();pts=Array.from({length:35},()=>new P());frame();}
  let deb;window.addEventListener('resize',()=>{clearTimeout(deb);deb=setTimeout(()=>{cancelAnimationFrame(raf);boot();},200);});
  new IntersectionObserver(([e])=>{if(e.isIntersecting){if(!raf)frame();}else{cancelAnimationFrame(raf);raf=null;}}).observe(cv.closest('.hero-new')||cv);
  boot();
})();

/* ══════════════════════════════════════════════════
   FULLPAGE ENGINE
══════════════════════════════════════════════════ */
const sections = [...document.querySelectorAll('[data-slide]')];
let current    = 0;
let animating  = false;

/* Le moteur fullpage ne doit s'activer QUE sur les pages qui contiennent
   réellement des sections [data-slide] (= la page d'accueil).
   Sans ce garde-fou, les pages légales (mentions, RGPD, CGV) qui chargent
   aussi ce script héritent du verrouillage de scroll (overflow:hidden +
   preventDefault systématique) sans avoir aucune section à naviguer —
   ce qui les rendait totalement bloquées sur desktop. */
const HAS_FULLPAGE = sections.length > 0;

function isDesktop() { return window.innerWidth > 768; }

/* Positionner toutes les sections */
function initLayout() {
  if (!isDesktop() || !HAS_FULLPAGE) return;
  document.body.style.overflow   = 'hidden';
  document.body.style.height     = '100svh';
  document.documentElement.style.overflow = 'hidden';
  document.documentElement.style.height   = '100svh';

  sections.forEach((s, i) => {
    s.style.position  = 'fixed';
    s.style.top       = '0';
    s.style.left      = '0';
    s.style.width     = '100%';
    s.style.height    = '100svh';
    s.style.zIndex    = i === current ? '1' : '0';
    s.style.visibility = i === current ? 'visible' : 'hidden';
    s.style.opacity    = i === current ? '1' : '0';
    s.style.transform  = `translateY(${(i - current) * 100}%)`;
    s.style.transition = 'none';
    /* La section elle-même reste overflow:hidden (cadre fixe) ;
       c'est son conteneur interne (.services-grid, .why-inner, etc.)
       qui scrolle réellement — voir getInnerScrollable(). */
    s.style.overflowY  = 'hidden';
    s.style.overflowX  = 'hidden';
    /* Sections non actives : hors de la navigation clavier / lecteur d'écran */
    if (i === current) { s.removeAttribute('aria-hidden'); s.inert = false; }
    else { s.setAttribute('aria-hidden', 'true'); s.inert = true; }
  });
}

/* Aller à une section avec animation */
function goTo(idx, immediate) {
  if (animating && !immediate) return;
  if (idx < 0 || idx >= sections.length) return;
  if (idx === current && !immediate) return;

  const prev = current;
  current = idx;
  animating = true;

  sections.forEach((s, i) => {
    const offset = i - idx;
    if (immediate) {
      s.style.transition  = 'none';
    } else {
      s.style.transition  = 'transform .55s cubic-bezier(.22,.61,.36,1), opacity .45s ease, visibility .55s ease';
    }
    s.style.transform   = `translateY(${offset * 100}%)`;
    s.style.opacity     = i === idx ? '1' : '0';
    s.style.visibility  = i === idx ? 'visible' : 'hidden';
    s.style.zIndex      = i === idx ? '2' : (i === prev ? '1' : '0');
    s.style.overflowY    = 'hidden';
    if (i === idx) { s.removeAttribute('aria-hidden'); s.inert = false; }
    else { s.setAttribute('aria-hidden', 'true'); s.inert = true; }
  });

  /* Déclencher les reveals de la section active */
  triggerReveals(sections[idx]);

  /* Mettre à jour UI */
  updateSideNav();
  updateWA();
  updateHeader();

  if (immediate) {
    animating = false;
  } else {
    /* Verrou de temps fixe : quelle que soit la façon dont ce goTo() a été
       déclenché (molette, clavier, clic), on interdit tout nouveau
       changement de section pendant la durée de l'animation + une courte
       pause. Voir le commentaire détaillé sur wheelUnlockAt plus bas. */
    wheelUnlockAt = Date.now() + 580 + WHEEL_COOLDOWN_MS;
    setTimeout(() => {
      animating = false;
      sections.forEach((s, i) => {
        s.style.zIndex    = i === current ? '1' : '0';
        s.style.visibility = i === current ? 'visible' : 'hidden';
      });
    }, 580);
  }
}

/* ── WHEEL ──
   Le scroll réel ne se fait pas sur .fullpage-slide elle-même
   mais sur son conteneur de grille interne (.services-grid,
   .process-track, .why-inner, .temoignages-grid, .contact-inner,
   .footer-studio-inner). On cherche ce conteneur scrollable DANS la
   section active ; s'il lui reste du contenu à dérouler dans la
   direction du scroll, on laisse faire le scroll natif au lieu
   de changer de section. */
const INNER_SCROLL_SELECTOR = '.services-grid, .process-track, .why-inner, .temoignages-grid, .contact-inner, .footer-studio-inner';

function getInnerScrollable(section) {
  if (!section) return null;
  // le conteneur direct dans la section
  return section.querySelector(INNER_SCROLL_SELECTOR);
}

let wheelAccum = 0;

/* Verrou basé sur une DURÉE FIXE plutôt que sur l'écart entre événements.
   ⚠️ Ancien comportement (bugué #1) : le verrou se levait dès qu'il y avait
   un "trou" de 130ms entre deux événements wheel. Sur trackpad (momentum),
   la traînée d'événements après un geste pouvait durer de 100ms à plus de
   2 secondes → changement de section tantôt instantané, tantôt bloqué
   plusieurs secondes, de façon imprévisible.
   Fix #1 : on ignore tout événement wheel tant que Date.now() < wheelUnlockAt,
   quelle que soit la fréquence des événements → verrou de durée fixe
   (animation + courte pause), identique à chaque changement de section.

   ⚠️ Bug #2 (introduit par le fix #1 seul) : une fois wheelUnlockAt atteint,
   si la traînée de momentum du geste précédent est encore active (ce qui
   arrive souvent : un flick franc peut continuer à émettre des micro-deltas
   bien après 830ms), ces événements résiduels s'accumulaient dans
   wheelAccum et finissaient par re-franchir le seuil → un DEUXIÈME
   changement de section se déclenchait tout seul juste après le premier,
   pour un seul geste physique de l'utilisateur (saut de 2 sections d'un coup).
   Fix #2 : juste après la levée du verrou dur, on exige en plus une vraie
   pause (WHEEL_SILENCE_MS) entre deux événements avant d'accepter le geste
   comme "neuf". Les événements résiduels, rapprochés, sont ignorés. Un
   filet de sécurité (WHEEL_MAX_WAIT_MS) évite un blocage si la traînée ne
   s'arrête jamais vraiment sur certains trackpads. */
let wheelUnlockAt   = 0;
let lastWheelTime    = 0;
const WHEEL_COOLDOWN_MS = 250; // pause fixe après l'animation avant d'envisager un nouveau geste
const WHEEL_SILENCE_MS  = 120; // pause minimale entre deux événements pour valider un geste neuf
const WHEEL_MAX_WAIT_MS = 500; // filet de sécurité au-delà du verrou dur

window.addEventListener('wheel', e => {
  if (!isDesktop() || !HAS_FULLPAGE) return;

  const activeSection = sections[current];
  const inner = getInnerScrollable(activeSection);
  const now = Date.now();

  if (inner && inner.scrollHeight > inner.clientHeight + 1) {
    const atTop    = inner.scrollTop <= 0;
    const atBottom = inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 1;

    /* preventDefault() est INDISPENSABLE ici : sans lui, le navigateur
       applique en plus son propre scroll natif sur ce même conteneur
       (puisqu'il est sous le curseur et réellement scrollable) — on
       obtenait donc un double scroll (JS + natif) pour un seul geste,
       d'où la sensation de scroll erratique / qui saute. */
    if (e.deltaY > 0 && !atBottom) { e.preventDefault(); inner.scrollTop += e.deltaY; lastWheelTime = now; return; }
    if (e.deltaY < 0 && !atTop)    { e.preventDefault(); inner.scrollTop += e.deltaY; lastWheelTime = now; return; }
  }

  e.preventDefault();

  const gap = now - lastWheelTime;
  lastWheelTime = now;

  if (animating || now < wheelUnlockAt) {
    wheelAccum = 0;
    return;
  }

  /* Verrou dur levé : si on vient tout juste de le lever (< WHEEL_MAX_WAIT_MS)
     ET que cet événement arrive quasiment sans pause depuis le précédent
     (< WHEEL_SILENCE_MS), c'est très probablement encore la traînée du
     geste précédent — on l'ignore plutôt que de l'accumuler. */
  const justUnlocked = (now - wheelUnlockAt) < WHEEL_MAX_WAIT_MS;
  if (justUnlocked && gap < WHEEL_SILENCE_MS) {
    wheelAccum = 0;
    return;
  }

  wheelAccum += e.deltaY;
  const THRESHOLD = 35;
  if (Math.abs(wheelAccum) >= THRESHOLD) {
    goTo(current + (wheelAccum > 0 ? 1 : -1));
    wheelAccum = 0;
  }
}, { passive: false });

/* ── KEYBOARD ── */
window.addEventListener('keydown', e => {
  if (!isDesktop() || !HAS_FULLPAGE) return;
  if (e.target?.closest('input,textarea,select')) return;
  if (['ArrowDown','PageDown'].includes(e.key) || (e.key===' '&&!e.shiftKey)) { e.preventDefault(); goTo(current+1); }
  if (['ArrowUp','PageUp'].includes(e.key)    || (e.key===' '&&e.shiftKey))  { e.preventDefault(); goTo(current-1); }
  if (e.key==='Home') { e.preventDefault(); goTo(0); }
  if (e.key==='End')  { e.preventDefault(); goTo(sections.length-1); }
});

/* ── TOUCH ── */
let tY = 0;
window.addEventListener('touchstart', e => { tY = e.touches[0].clientY; }, { passive:true });
window.addEventListener('touchend', e => {
  if (!isDesktop() || !HAS_FULLPAGE) return;
  const dy = tY - e.changedTouches[0].clientY;
  if (Math.abs(dy) < 50) return;
  goTo(current + (dy > 0 ? 1 : -1));
}, { passive:true });

/* ── SIDENAV ── */
document.querySelectorAll('.side-nav__dot').forEach(d =>
  d.addEventListener('click', () => goTo(+d.dataset.index))
);

/* ── LIENS INTERNES ── */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const t = document.querySelector(a.getAttribute('href'));
    if (!t) return;
    const i = sections.indexOf(t);
    if (i >= 0) { e.preventDefault(); goTo(i); }
  });
});

/* ══ REVEALS PAR SECTION ══ */
function triggerReveals(section) {
  if (!section) return;
  section.querySelectorAll('.reveal,.reveal-left,.reveal-right,.reveal-scale').forEach(el => {
    el.classList.remove('active');
    setTimeout(() => el.classList.add('active'), 50);
  });
  section.querySelectorAll('.step-num').forEach(el => {
    el.style.transform = 'scale(.75)';
    el.style.opacity   = '0';
    setTimeout(() => { el.style.transform='scale(1)'; el.style.opacity='1'; }, 100);
  });
}

/* ══ SIDE NAV ══ */
function updateSideNav() {
  const nav = document.getElementById('sideNav');
  const ov  = document.getElementById('sectionNameOverlay');
  const nm  = document.getElementById('sectionNameText');
  if (!nav) return;
  nav.classList.toggle('visible', current > 0);
  nav.querySelectorAll('.side-nav__dot').forEach((d,i) => d.classList.toggle('active', i===current));
  if (ov && nm) {
    const name = sections[current]?.dataset?.sectionName || '';
    nm.textContent = name;
    ov.classList.toggle('visible', !!name && current > 0);
  }
}

/* ══ PROGRESS BAR ══ */
function updateProgress() {
  const bar = document.getElementById('scrollProgress');
  if (!bar) return;
  const pct = sections.length > 1 ? (current / (sections.length-1)) * 100 : 0;
  bar.style.width = pct + '%';
}

/* ══ BOUTON WA ══ */
function updateWA() {
  const btn = document.getElementById('afToggle');
  if (!btn) return;
  btn.classList.toggle('is-visible', current > 0);
  const lastTwo = current >= sections.length - 2;
  btn.classList.toggle('hide-wa', lastTwo);
  updateProgress();
}

/* ══ HEADER ══ */
function updateHeader() {
  document.getElementById('header')?.classList.toggle('scrolled', current > 0);
}

/* ══ FLOATER TOGGLE ══ */
(function(){
  const btn     = document.getElementById('afToggle');
  const floater = document.getElementById('aeraFloater');
  if (!btn || !floater) return;
  const WA_HTML = btn.innerHTML;
  const X_HTML  = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  let open = false;
  const close = () => { open=false; floater.classList.remove('is-visible'); btn.classList.remove('open'); btn.innerHTML=WA_HTML; };
  btn.addEventListener('click', () => { open=!open; floater.classList.toggle('is-visible',open); btn.classList.toggle('open',open); btn.innerHTML=open?X_HTML:WA_HTML; });
  floater.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
  document.addEventListener('click', e => { if(open&&!floater.contains(e.target)&&!btn.contains(e.target)) close(); });
})();

/* ══ TILT 3D TÉMOIGNAGES ══ */
document.querySelectorAll('.temoignage').forEach(card => {
  let raf;
  card.addEventListener('mousemove', e => {
    cancelAnimationFrame(raf);
    raf=requestAnimationFrame(()=>{const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;card.style.transform=`translateY(-4px) rotateX(${(-y*3).toFixed(2)}deg) rotateY(${(x*3).toFixed(2)}deg)`;});
  });
  card.addEventListener('mouseleave', ()=>{cancelAnimationFrame(raf);card.style.transition='transform .5s ease';card.style.transform='';setTimeout(()=>card.style.transition='',520);});
  card.addEventListener('mouseenter', ()=>{card.style.transition='transform .08s ease';});
});

/* ══ MENU MOBILE ══ */
const menuBtn=document.getElementById('menuBtn'), navEl=document.getElementById('nav');
menuBtn?.addEventListener('click',()=>{navEl.classList.toggle('open');menuBtn.classList.toggle('open');});
navEl?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{navEl.classList.remove('open');menuBtn?.classList.remove('open');}));
document.addEventListener('click',e=>{if(!navEl?.contains(e.target)&&!menuBtn?.contains(e.target)){navEl?.classList.remove('open');menuBtn?.classList.remove('open');}});

/* ══ FORMULAIRE ══
   ⚠️ À CONFIGURER : si tu as un webhook n8n (comme pour Morais Cleaning),
   colle son URL ici. Le formulaire l'utilisera en priorité. Sans URL,
   il bascule sur un envoi par email (mailto) qui fonctionne sans backend. */
const FORM_WEBHOOK_URL = '/contact-handler.php';

document.getElementById('contactForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const form   = e.target;
  const btn    = form.querySelector('button[type=submit]');
  const orig   = btn.innerHTML;
  const data   = new FormData(form);
  const name   = (data.get('name')||'').toString().trim();
  const email  = (data.get('email')||'').toString().trim();

  /* Validation minimale (le novalidate du HTML désactive la validation native) */
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (!name || !emailOk) {
    btn.style.cssText += 'background:#ef4444;color:#fff;';
    btn.innerHTML = 'Nom et email valides requis';
    setTimeout(()=>{ btn.removeAttribute('style'); btn.innerHTML = orig; }, 2500);
    return;
  }

  btn.disabled = true;
  btn.innerHTML = 'Envoi…';

  try {
    if (FORM_WEBHOOK_URL) {
      const payload = Object.fromEntries(data.entries());
      const res = await fetch(FORM_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('webhook error ' + res.status);
    } else {
      /* Fallback sans backend : ouvre le client mail avec le message pré-rempli */
      const subject = encodeURIComponent('Demande de devis — ' + name);
      const body = encodeURIComponent(
        `Nom: ${name}\nEntreprise: ${data.get('company')||'-'}\nEmail: ${email}\nService: ${data.get('service')||'-'}\n\nMessage:\n${data.get('message')||'-'}`
      );
      window.location.href = `mailto:contact@aera.cleaning?subject=${subject}&body=${body}`;
    }

    btn.innerHTML = '✓ Envoyé';
    btn.style.cssText += 'background:#22c55e;color:#fff;';
    form.reset();
  } catch (err) {
    btn.innerHTML = '✗ Erreur — réessayez';
    btn.style.cssText += 'background:#ef4444;color:#fff;';
  } finally {
    setTimeout(() => { btn.disabled = false; btn.innerHTML = orig; btn.removeAttribute('style'); }, 4000);
  }
});

/* ══ RESIZE ══ */
window.addEventListener('resize', () => {
  if (!HAS_FULLPAGE) return;
  if (isDesktop()) {
    if (!animating) { initLayout(); goTo(current, true); }
  } else {
    resetMobile();
  }
});

/* ══ MOBILE RESET ══ */
function resetMobile() {
  document.body.style.overflow   = '';
  document.body.style.height     = '';
  document.documentElement.style.overflow = '';
  document.documentElement.style.height   = '';
  sections.forEach(s => {
    s.style.position   = '';
    s.style.top        = '';
    s.style.left       = '';
    s.style.width      = '';
    s.style.height     = '';
    s.style.zIndex     = '';
    s.style.visibility = '';
    s.style.opacity    = '';
    s.style.transform  = '';
    s.style.transition = '';
    s.style.overflowY  = '';
    s.style.overflowX  = '';
    s.removeAttribute('aria-hidden');
    s.inert = false;
  });
  // Activer tous les reveals sur mobile
  document.querySelectorAll('.reveal,.reveal-left,.reveal-right,.reveal-scale').forEach(el => el.classList.add('active'));
  document.querySelectorAll('.step-num').forEach(el => { el.style.transform='scale(1)'; el.style.opacity='1'; });
}

/* ══ INIT ══ */
if (HAS_FULLPAGE) {
  if (isDesktop()) {
    initLayout();
    goTo(0, true);
    updateSideNav();
    updateWA();
    updateHeader();
  } else {
    resetMobile();
  }
}
