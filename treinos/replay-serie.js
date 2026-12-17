// Replay genérico (terra, supino, puxador, tríceps, rosca): linhas no corpo coloridas pelo critério,
// ângulo da articulação principal, contador e pausa no ponto-chave de cada repetição.
import { CRIT } from './correcao.js?v=202612171500';

const COR = { verde: '#1e9e5a', amarelo: '#e0a100', vermelho: '#e5484d', azul: '#1a73e8', branco: 'rgba(255,255,255,.92)' };
const grau = (r) => (r * 180) / Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function criaReplaySerie({ canvas, video, r, W: W0, H: H0 }) {
  const ctx = canvas.getContext('2d');
  const esc0 = Math.min(1, 960 / Math.max(W0, H0));
  const W = Math.round(W0 * esc0), H = Math.round(H0 * esc0), esc = Math.max(W, H) / 1000;
  const nCrit = Object.keys(r.repeticoes[0].crit).length;
  const CH = Math.round((70 + Math.ceil(nCrit / 2) * 42) * esc);
  canvas.width = W; canvas.height = H + CH;
  const Q = r.quadros, I = r.indices, reps = r.repeticoes, D = r.desenho;
  const [tIni, tFim] = r.trecho;
  let cartao = null;

  function pontos(t) {
    if (t <= Q[0].t || t >= Q[Q.length - 1].t) {
      const q = t <= Q[0].t ? Q[0] : Q[Q.length - 1];
      return (n) => ({ x: q.lm[I[n]].x * esc0, y: q.lm[I[n]].y * esc0 });
    }
    let a = 0, b = Q.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (Q[m].t <= t) a = m; else b = m; }
    const k = (t - Q[a].t) / (Q[b].t - Q[a].t || 1);
    return (n) => { const p = Q[a].lm[I[n]], q = Q[b].lm[I[n]]; return { x: (p.x + (q.x - p.x) * k) * esc0, y: (p.y + (q.y - p.y) * k) * esc0 }; };
  }
  const angEntre = (a, v, b) => {
    const x1 = a.x - v.x, y1 = a.y - v.y, x2 = b.x - v.x, y2 = b.y - v.y;
    return grau(Math.acos(clamp((x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) * Math.hypot(x2, y2) || 1), -1, 1)));
  };
  const repDe = (t) => reps.find((x) => t >= x.tIni - 0.2 && t <= x.tFim + 0.2);

  function desenha(t) {
    ctx.drawImage(video, 0, 0, W, H);
    if (t >= tIni - 0.2 && t <= tFim + 0.2) {
      const p = pontos(t), rep = repDe(t);
      // perto do ponto-chave a linha ganha a cor do resultado
      const perto = rep && Math.abs(t - rep.tChave) <= Math.max(0.35, (rep.tFim - rep.tIni) * 0.3);
      const corDe = (k, fixa) => (fixa ? COR[fixa] : k && perto ? COR[rep.crit[k]] || COR.branco : COR.branco);
      if (D.prumo) { // linha do meio do pé (terra: a barra deve andar por ela)
        const c = p('calcanhar'), po = p('ponta'), x = (c.x + po.x) / 2, om = p('ombro');
        linha(ctx, { x, y: c.y }, { x, y: Math.min(om.y, c.y) - 40 * esc }, corDe(D.prumo), 3 * esc, false, [10 * esc, 9 * esc]);
      }
      for (const [a, b, k, fixa] of D.segs) linha(ctx, p(a), p(b), corDe(k, fixa), 7 * esc, true);
      const pts = [...new Set(D.segs.flat().filter((x) => typeof x === 'string' && x in I))];
      for (const n of pts) { const k = p(n); ctx.beginPath(); ctx.arc(k.x, k.y, 7 * esc, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3 * esc; ctx.strokeStyle = '#0f2a47'; ctx.stroke(); }
      if (D.angulo) {
        const A = D.angulo, v = p(A.v), ang = angEntre(p(A.a), v, p(A.b));
        const cc = corDe(A.crit);
        etiqueta(ctx, v.x + 18 * esc, v.y - 24 * esc, `${A.rot} ${Math.round(ang)}°`, cc === COR.branco ? '#0f2a47' : cc, esc);
      }
    }
    const n = reps.filter((x) => t >= x.tChave).length;
    ctx.save(); ctx.fillStyle = 'rgba(15,42,71,.88)'; ctx.beginPath(); ctx.roundRect(12 * esc, 12 * esc, 150 * esc, 46 * esc, 12 * esc); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${24 * esc}px Inter, system-ui, sans-serif`; ctx.textBaseline = 'middle';
    ctx.fillText(`Rep ${n}/${reps.length}`, 26 * esc, 36 * esc); ctx.restore();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H, W, CH);
    ctx.fillStyle = '#e3e8ef'; ctx.fillRect(0, H, W, 2 * esc);
    if (cartao) desenhaCartao(cartao);
    else {
      ctx.fillStyle = '#5b6b7f'; ctx.font = `600 ${19 * esc}px Inter, system-ui, sans-serif`;
      ctx.fillText('O vídeo para em cada repetição', 20 * esc, H + 50 * esc);
      ctx.fillText('e mostra o resultado aqui.', 20 * esc, H + 78 * esc);
    }
  }

  function desenhaCartao(rep) {
    const pad = 20 * esc, y0 = H + 38 * esc;
    ctx.fillStyle = rep.boa ? COR.verde : COR.vermelho;
    ctx.font = `800 ${22 * esc}px Inter, system-ui, sans-serif`;
    ctx.fillText(`Repetição ${rep.n}: ${rep.boa ? 'boa ✓' : 'precisa ajustar'}`, pad, y0);
    const colW = (W - pad * 2) / 2;
    Object.entries(rep.crit).forEach(([k, v], i) => {
      const x = pad + (i % 2) * colW, y = y0 + 40 * esc + Math.floor(i / 2) * 42 * esc;
      ctx.fillStyle = COR[v]; ctx.beginPath(); ctx.arc(x + 8 * esc, y - 6 * esc, 8 * esc, 0, 7); ctx.fill();
      ctx.fillStyle = '#0f2a47'; ctx.font = `700 ${18 * esc}px Inter, system-ui, sans-serif`;
      ctx.fillText(CRIT[k].nome, x + 24 * esc, y);
      ctx.fillStyle = '#5b6b7f'; ctx.font = `500 ${16 * esc}px Inter, system-ui, sans-serif`;
      ctx.fillText(CRIT[k][v] || '', x + 24 * esc, y + 19 * esc);
    });
  }

  let raf = 0, ultimoT = -1, congelado = null, parado = false;
  function quadro() {
    const t = video.currentTime;
    if (congelado) {
      desenha(congelado.t);
      if (performance.now() > congelado.ate && !parado) { congelado = null; video.play().catch(() => {}); }
    } else {
      const rep = reps.find((x) => ultimoT >= 0 && ultimoT < x.tChave && t >= x.tChave);
      if (rep && !video.paused) { video.pause(); cartao = rep; congelado = { t: rep.tChave, ate: performance.now() + 2200 }; desenha(rep.tChave); }
      else desenha(t);
      if (t >= tFim + 0.4 || video.ended) { video.currentTime = Math.max(0, tIni - 0.3); ultimoT = -1; cartao = null; if (!parado) video.play().catch(() => {}); }
      else ultimoT = t;
    }
    raf = requestAnimationFrame(quadro);
  }
  const buscaTempo = (t) => new Promise((ok) => {
    if (Math.abs(video.currentTime - t) < 0.01) return ok();
    const z = setTimeout(ok, 3000);
    video.addEventListener('seeked', () => { clearTimeout(z); ok(); }, { once: true });
    video.currentTime = t;
  });
  return {
    inicia() { video.muted = true; video.playbackRate = 0.7; video.currentTime = Math.max(0, tIni - 0.3); video.play().catch(() => {}); cancelAnimationFrame(raf); raf = requestAnimationFrame(quadro); },
    para() { cancelAnimationFrame(raf); video.pause(); },
    alterna() { parado = !parado; if (parado) video.pause(); else { congelado = null; video.play().catch(() => {}); } return parado; },
    vaiPara(rep) { congelado = null; parado = false; cartao = null; video.currentTime = Math.max(tIni, rep.tChave - 1.5); ultimoT = -1; video.play().catch(() => {}); },
    async foto(rep, larg = 540) {
      const estava = !video.paused; video.pause();
      await buscaTempo(rep.tChave); cartao = rep; desenha(rep.tChave);
      const k = Math.min(1, larg / canvas.width), c = document.createElement('canvas');
      c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
      c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
      if (estava) video.play().catch(() => {});
      return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.78));
    },
  };
}

function linha(ctx, a, b, cor, larg, sombra, tracejado) {
  ctx.save(); ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineCap = 'round';
  if (tracejado) ctx.setLineDash(tracejado);
  if (sombra) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 6; }
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
}
function etiqueta(ctx, x, y, texto, cor, esc) {
  ctx.save(); ctx.font = `700 ${17 * esc}px Inter, system-ui, sans-serif`;
  const w = ctx.measureText(texto).width + 16 * esc, h = 28 * esc;
  ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.beginPath(); ctx.roundRect(x, y - h / 2, w, h, 8 * esc); ctx.fill();
  ctx.strokeStyle = cor; ctx.lineWidth = 2 * esc; ctx.stroke();
  ctx.fillStyle = cor; ctx.textBaseline = 'middle'; ctx.fillText(texto, x + 8 * esc, y + 1); ctx.restore();
}
