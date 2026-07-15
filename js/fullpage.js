/* ════════════════════════════════════════════
   ÆRÆ · FULLPAGE IMMERSIVE SYSTEM · JS
   ════════════════════════════════════════════ */
(function(){
'use strict';

/* ── Config ─────────────────────────────────── */
const CFG = [
  {id:'accueil',      label:'01 · Accueil',      accent:'#5AACFF', fx:'vortex',  el:null},
  {id:'pourqui',      label:'02 · Le problème',  accent:'#FF6B6B', fx:'burst',   el:null},
  {id:'valeur',       label:'03 · La solution',  accent:'#22C98A', fx:'rise',    el:null},
  {id:'temoignages',  label:'04 · Témoignages',  accent:'#FFD060', fx:'sparkle', el:null},
  {id:'services',     label:'05 · Savoir-faire', accent:'#5AACFF', fx:'cascade', el:null},
  {id:'realisations', label:'06 · Réalisations', accent:'#5AACFF', fx:'ripple',  el:null},
  {id:'apropos',      label:'07 · Philosophie',  accent:'#A78BFA', fx:'drift',   el:null},
  {id:'methode',      label:'08 · Méthode',      accent:'#FFD060', fx:'pulse',   el:null},
  {id:'prestations',  label:'09 · Prestations',  accent:'#A78BFA', fx:'cascade', el:null},
  {id:'formules',     label:'10 · Formules',     accent:'#FFD060', fx:'rain',    el:null},
  {id:'options',      label:'11 · Options',      accent:'#5AACFF', fx:'fade',    el:null},
  {id:'faq',          label:'12 · FAQ',          accent:'#5AACFF', fx:'fade',    el:null},
  {id:'contact',      label:'13 · Contact',      accent:'#5AACFF', fx:'vortex',  el:null},
  {id:'__footer__',   label:'14 · Studio',       accent:'#5AACFF', fx:'fade',    el:null},
];

/* ── DOM ─────────────────────────────────────── */
const canvas = document.getElementById('fp-canvas');
const flash  = document.getElementById('fp-flash');
const bar    = document.getElementById('fp-bar');
const info   = document.getElementById('fp-info');
const nav    = document.getElementById('fp-nav');
const ctx    = canvas.getContext('2d');
let W, H;

function rsz(){W=canvas.width=window.innerWidth;H=canvas.height=window.innerHeight;}
rsz(); window.addEventListener('resize',rsz);

/* ── Sections DOM ────────────────────────────── */
const footerEl = document.querySelector('footer[role="contentinfo"]');
const secs = CFG.map(c => {
  const el = c.id === '__footer__'
    ? footerEl
    : document.getElementById(c.id);
  return el ? {...c, el} : null;
}).filter(Boolean);
let cur = 0, busy = false;
const revealed = new Set();

/* ── Particule ───────────────────────────────── */
class P{
  constructor(x,y,acc,type){
    this.acc=acc; this.type=type; this.life=1;
    this.size=1+Math.random()*3.5;
    const a=Math.random()*Math.PI*2, sp=2+Math.random()*4;
    switch(type){
      case 'rise':
        this.x=(Math.random()-.5)*W+W/2; this.y=H*.7+Math.random()*H*.3;
        this.vx=(Math.random()-.5)*.5; this.vy=-(1.5+Math.random()*2.5); break;
      case 'rain':
        this.x=Math.random()*W; this.y=-20-Math.random()*H*.4;
        this.vx=(Math.random()-.5)*.4; this.vy=3+Math.random()*4; break;
      case 'vortex':
        const r=30+Math.random()*200, ang=Math.random()*Math.PI*2;
        this.x=W/2+Math.cos(ang)*r; this.y=H/2+Math.sin(ang)*r;
        this.vx=-Math.sin(ang)*(1.5+Math.random()*2.5);
        this.vy= Math.cos(ang)*(1.5+Math.random()*2.5); break;
      case 'drift':
        this.x=(Math.random()-.5)*W+W/2; this.y=H*.5+Math.random()*H*.4;
        this.vx=(Math.random()-.5)*1.2; this.vy=-(0.3+Math.random()*.9); break;
      case 'fade':
        this.x=Math.random()*W; this.y=Math.random()*H;
        this.vx=(Math.random()-.5)*.8; this.vy=(Math.random()-.5)*.8; break;
      default: /* burst, sparkle, cascade, ripple, pulse */
        this.x=x; this.y=y;
        this.vx=Math.cos(a)*sp; this.vy=Math.sin(a)*sp;
        if(type==='cascade'){this.x=Math.random()*W;this.y=H*.3+Math.random()*H*.4;}
    }
    this.dec=.010+Math.random()*.016;
  }
  tick(){
    this.x+=this.vx; this.y+=this.vy;
    if(this.type==='burst'||this.type==='sparkle'){this.vx*=.93;this.vy*=.93;this.vy+=.05;}
    if(this.type==='vortex'){this.vx*=.97;this.vy*=.97;}
    this.life-=this.dec;
  }
  draw(){
    if(this.life<=0)return;
    ctx.save(); ctx.globalAlpha=Math.max(0,this.life)*.72;
    ctx.fillStyle=this.acc;
    ctx.beginPath(); ctx.arc(this.x,this.y,this.size,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }
}

/* ── Ripple ──────────────────────────────────── */
class Ripple{
  constructor(x,y,acc){this.x=x;this.y=y;this.acc=acc;this.r=0;this.life=1;}
  tick(){this.r+=15;this.life-=.028;}
  draw(){
    if(this.life<=0)return;
    ctx.save(); ctx.globalAlpha=Math.max(0,this.life)*.45;
    ctx.strokeStyle=this.acc; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(this.x,this.y,this.r,0,Math.PI*2); ctx.stroke();
    ctx.restore();
  }
}

/* ── Pool ────────────────────────────────────── */
let pool=[], ripples=[], flashAl=0, flashCol='#5AACFF';

function spawnFX(type, accent, cx, cy){
  cx=cx||W/2; cy=cy||H/2;
  const N={burst:110,rise:130,rain:150,vortex:110,drift:90,sparkle:100,cascade:90,ripple:70,pulse:65,fade:45};
  for(let i=0;i<(N[type]||80);i++) pool.push(new P(cx,cy,accent,type));
  if(['burst','vortex','ripple','pulse','sparkle'].includes(type)){
    ripples.push(new Ripple(cx,cy,accent));
    setTimeout(()=>ripples.push(new Ripple(cx,cy,accent)),200);
    setTimeout(()=>ripples.push(new Ripple(cx,cy,accent)),400);
  }
  flashAl=type==='fade'?.08:type==='pulse'?.1:.28;
  flashCol=accent;
}

/* ── Render ──────────────────────────────────── */
(function render(){
  requestAnimationFrame(render);
  ctx.clearRect(0,0,W,H);
  if(flashAl>0){
    flash.style.background=flashCol;
    flash.style.opacity=Math.min(.99,flashAl);
    flashAl=Math.max(0,flashAl-.022);
  } else { flash.style.opacity=0; }
  ripples=ripples.filter(r=>{r.tick();r.draw();return r.life>0&&r.r<Math.max(W,H);});
  pool=pool.filter(p=>{p.tick();p.draw();return p.life>0;});
})();

/* ── Reveal contenu section ──────────────────── */
function revealSection(sec){
  if(revealed.has(sec.id)) return;
  revealed.add(sec.id);
  const el=sec.el;

  /* éléments en cascade */
  const lines  = [...el.querySelectorAll('.hero-title-line')];
  const texts  = [...el.querySelectorAll('.hero-overline,.hero-subtitle,.hero-actions,.hero-stat,.hero-visual,.hero-card,.reveal-text,.sol-banner,.svc-xp-block')];
  const cards  = [...el.querySelectorAll('.reveal-card')];

  let delay=0;
  lines.forEach(l=>{
    setTimeout(()=>l.classList.add('fp-in'), delay);
    delay+=120;
  });
  texts.forEach(t=>{
    if(!lines.includes(t)){
      setTimeout(()=>t.classList.add('fp-in'), delay);
      delay+=90;
    }
  });
  cards.forEach((c,i)=>{
    setTimeout(()=>c.classList.add('fp-in'), delay+i*100);
  });
}

/* ── Transition ──────────────────────────────── */
function go(next){
  if(busy)return;
  next=((next%secs.length)+secs.length)%secs.length;
  if(next===cur)return;
  busy=true;

  const goDown = next>cur||(cur===secs.length-1&&next===0);
  const prevSec=secs[cur];
  const nextSec=secs[next];

  prevSec.el.classList.remove('fp-active');
  prevSec.el.classList.add(goDown?'fp-to-top':'fp-to-bot');

  nextSec.el.classList.remove('fp-to-top','fp-to-bot','fp-from-top','fp-from-bot');
  nextSec.el.classList.add(goDown?'fp-from-bot':'fp-from-top');

  spawnFX(nextSec.fx, nextSec.accent, W/2, H*.45);

  bar.style.width=Math.round((next/(secs.length-1))*100)+'%';
  bar.style.background=nextSec.accent;
  info.textContent=nextSec.label;
  info.style.color=nextSec.accent;
  info.style.opacity='1';

  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    nextSec.el.classList.add('fp-active');
    nextSec.el.classList.remove('fp-from-bot','fp-from-top');
    setTimeout(()=>{
      prevSec.el.classList.remove('fp-to-top','fp-to-bot');
      revealSection(nextSec);
      cur=next;
      setTimeout(()=>{ busy=false; }, 200);
    },620);
  }));
}

/* ── Init ────────────────────────────────────── */
secs.forEach(s=>s.el.classList.remove('fp-active'));
secs[0].el.classList.add('fp-active');
bar.style.width='0%';
bar.style.background=secs[0].accent;
info.textContent=secs[0].label;
info.style.color=secs[0].accent;

setTimeout(()=>{
  info.style.opacity='1';
  nav.style.opacity='1';
  revealSection(secs[0]);
},900);

/* ── Scroll — anti double-saut ───────────────── */
let wheelAcc = 0, wheelLast = 0, wheelTimer = null;

window.addEventListener('wheel', e => {
  if (busy) { e.preventDefault(); return; }
  /* Allow inner scroll if section overflows */
  const sec = secs[cur]?.el;
  if (sec) {
    const scrollable = sec.scrollHeight > sec.clientHeight + 8;
    if (scrollable) {
      const atTop = sec.scrollTop <= 2;
      const atBot = sec.scrollTop + sec.clientHeight >= sec.scrollHeight - 2;
      if (e.deltaY > 0 && !atBot) return;   /* scrolling down, not at bottom */
      if (e.deltaY < 0 && !atTop) return;   /* scrolling up, not at top */
    }
  }
  e.preventDefault();
  const now = Date.now();
  if (now - wheelLast > 150) wheelAcc = 0;
  wheelLast = now;
  wheelAcc += e.deltaY;
  clearTimeout(wheelTimer);
  if (wheelAcc > 180) {
    wheelAcc = 0; go(cur + 1);
  } else if (wheelAcc < -180) {
    wheelAcc = 0; go(cur - 1);
  } else {
    wheelTimer = setTimeout(() => { wheelAcc = 0; }, 400);
  }
}, { passive: false });

/* ── Touch ───────────────────────────────────── */
let ty0 = 0;
window.addEventListener('touchstart', e => { ty0 = e.touches[0].clientY; }, { passive: true });
window.addEventListener('touchend', e => {
  const dy = ty0 - e.changedTouches[0].clientY;
  if (Math.abs(dy) < 60) return;
  /* Allow inner scroll if section overflows */
  const sec = secs[cur]?.el;
  if (sec) {
    const scrollable = sec.scrollHeight > sec.clientHeight + 8;
    if (scrollable) {
      const atTop = sec.scrollTop <= 2;
      const atBot = sec.scrollTop + sec.clientHeight >= sec.scrollHeight - 2;
      /* Swiping up (go next) — only if at bottom */
      if (dy > 0 && !atBot) return;
      /* Swiping down (go prev) — only if at top */
      if (dy < 0 && !atTop) return;
    }
  }
  if (dy > 0) go(cur + 1); else go(cur - 1);
}, { passive: true });

/* ── Touches clavier ─────────────────────────── */
window.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'PageDown') go(cur + 1);
  if (e.key === 'ArrowUp'   || e.key === 'PageUp'  ) go(cur - 1);
});

/* ── Liens ancres nav ────────────────────────── */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  const target = a.getAttribute('href').slice(1);
  const idx = secs.findIndex(s => s.id === target);
  if (idx >= 0) a.addEventListener('click', e => { e.preventDefault(); go(idx); });
});

})();
