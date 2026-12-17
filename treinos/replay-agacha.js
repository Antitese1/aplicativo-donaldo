// Replay da série: vídeo do aluno com linhas no corpo, contador de repetições
// e pausa no fundo de cada repetição mostrando o resultado (tema claro embaixo).
const COR = { verde: '#1e9e5a', amarelo: '#e0a100', vermelho: '#e5484d', azul: '#1a73e8', branco: 'rgba(255,255,255,.92)' };
const grau = (r) => (r * 180) / Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ROT = {
  prof: { nome: 'Profundidade', verde: 'boa', amarelo: 'aceitável', vermelho: 'faltou descer' },
  tronco: { nome: 'Tronco', verde: 'bem posicionado', amarelo: 'inclinou um pouco', vermelho: 'inclinou demais' },
  calcanhar: { nome: 'Calcanhar', verde: 'no chão', vermelho: 'saiu do chão' },
  controle: { nome: 'Descida', verde: 'controlada', amarelo: 'rápida' },
};

export function criaReplayAgacha({ canvas, video, r, W: W0, H: H0 }) {
  const ctx = canvas.getContext('2d');
  const esc0 = Math.min(1, 960 / Math.max(W0, H0));
  const W = Math.round(W0 * esc0), H = Math.round(H0 * esc0), esc = Math.max(W, H) / 1000;
  const CH = Math.round(175 * esc);
  canvas.width = W; canvas.height = H + CH;
  const Q = r.quadros, I = r.indices, frente = r.frente, reps = r.repeticoes;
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
  const angV = (a, b) => grau(Math.atan2((b.x - a.x) * frente, a.y - b.y));
  const repDe = (t) => reps.find((x) => t >= x.tIni - 0.3 && t <= x.tFim + 0.3);
  const feitasAte = (t) => reps.filter((x) => t >= x.tFundo).length;

  function desenha(t) {
    ctx.drawImage(video, 0, 0, W, H);
    if (t >= tIni - 0.2 && t <= tFim + 0.2) {
      const p = pontos(t);
      const tor = p('tornozelo'), joe = p('joelho'), qua = p('quadril'), omb = p('ombro'), cal = p('calcanhar'), pon = p('ponta');
      const flexQ = 180 - angEntre(omb, qua, joe);
      const fase = clamp((qua.y / esc0 - r.yEmPe) / r.canelaLen / r.maxF, 0, 1);
      const rep = repDe(t);
      const embaixo = fase > 0.5;
      const corProf = !embaixo ? COR.branco : flexQ >= 110 ? COR.verde : flexQ >= 100 ? COR.amarelo : COR.vermelho;
      const corTronco = !embaixo || !rep ? COR.branco : COR[rep.crit.tronco];
      const ext = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      // canela (informação) e pé
      linha(ctx, tor, ext(tor, joe, 1.25), COR.azul, 5 * esc);
      linha(ctx, cal, pon, 'rgba(255,255,255,.75)', 4 * esc);
      // coxa e tronco
      linha(ctx, joe, qua, corProf, 7 * esc, true);
      linha(ctx, qua, ext(qua, omb, 1.1), corTronco, 7 * esc, true);
      // arco do ângulo do quadril
      const a1 = Math.atan2(omb.y - qua.y, omb.x - qua.x), a2 = Math.atan2(joe.y - qua.y, joe.x - qua.x);
      let d = a2 - a1; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      ctx.save(); ctx.strokeStyle = corProf; ctx.lineWidth = 4 * esc; ctx.beginPath(); ctx.arc(qua.x, qua.y, 34 * esc, a1, a1 + d, d < 0); ctx.stroke(); ctx.restore();
      for (const k of [tor, joe, qua, omb]) { ctx.beginPath(); ctx.arc(k.x, k.y, 7 * esc, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3 * esc; ctx.strokeStyle = '#0f2a47'; ctx.stroke(); }
      const atras = -frente;
      etiqueta(ctx, qua.x + atras * 44 * esc, qua.y + 8 * esc, `Quadril ${Math.round(Math.max(0, flexQ))}°`, corProf === COR.branco ? '#0f2a47' : corProf, esc, atras < 0);
      etiqueta(ctx, joe.x + frente * 22 * esc, joe.y + 26 * esc, `Canela ${Math.round(angV(tor, joe))}°`, COR.azul, esc, frente < 0);
      if (rep && embaixo) etiqueta(ctx, omb.x + atras * 30 * esc, omb.y - 12 * esc, `Tronco ${Math.round(angV(qua, omb))}°`, corTronco === COR.branco ? '#0f2a47' : corTronco, esc, atras < 0);
    }
    // contador
    const n = feitasAte(t);
    ctx.save(); ctx.fillStyle = 'rgba(15,42,71,.88)'; ctx.beginPath(); ctx.roundRect(12 * esc, 12 * esc, 150 * esc, 46 * esc, 12 * esc); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `800 ${24 * esc}px Inter, system-ui, sans-serif`; ctx.textBaseline = 'middle';
    ctx.fillText(`Rep ${n}/${reps.length}`, 26 * esc, 36 * esc); ctx.restore();
    // faixa do resultado (clara)
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H, W, CH);
    ctx.fillStyle = '#e3e8ef'; ctx.fillRect(0, H, W, 2 * esc);
    if (cartao) desenhaCartao(cartao);
    else {
      ctx.fillStyle = '#5b6b7f'; ctx.font = `600 ${19 * esc}px Inter, system-ui, sans-serif`;
      ctx.fillText('O vídeo para no fundo de cada repetição', 20 * esc, H + 62 * esc);
      ctx.fillText('e mostra o resultado aqui.', 20 * esc, H + 90 * esc);
    }
  }

  function desenhaCartao(rep) {
    const pad = 20 * esc, y0 = H + 40 * esc;
    ctx.fillStyle = rep.boa ? COR.verde : COR.vermelho;
    ctx.font = `800 ${22 * esc}px Inter, system-ui, sans-serif`;
    ctx.fillText(`Repetição ${rep.n}: ${rep.boa ? 'boa ✓' : 'precisa ajustar'}`, pad, y0);
    const itens = Object.entries(rep.crit);
    const colW = (W - pad * 2) / 2;
    itens.forEach(([k, v], i) => {
      const x = pad + (i % 2) * colW, y = y0 + 42 * esc + Math.floor(i / 2) * 40 * esc;
      ctx.fillStyle = COR[v]; ctx.beginPath(); ctx.arc(x + 8 * esc, y - 6 * esc, 8 * esc, 0, 7); ctx.fill();
      ctx.fillStyle = '#0f2a47'; ctx.font = `700 ${18 * esc}px Inter, system-ui, sans-serif`;
      const extra = k === 'prof' ? ` ${Math.round(rep.medidas.quadril)}°` : '';
      ctx.fillText(`${ROT[k].nome}${extra}`, x + 24 * esc, y);
      ctx.fillStyle = '#5b6b7f'; ctx.font = `500 ${16 * esc}px Inter, system-ui, sans-serif`;
      ctx.fillText(ROT[k][v] || '', x + 24 * esc, y + 19 * esc);
    });
  }

  let raf = 0, ultimoT = -1, congelado = null, parado = false, vel = 0.7;
  function quadro() {
    const t = video.currentTime;
    if (congelado) {
      desenha(congelado.t);
      if (performance.now() > congelado.ate && !parado) { congelado = null; video.play().catch(() => {}); }
    } else {
      const rep = reps.find((x) => ultimoT >= 0 && ultimoT < x.tFundo && t >= x.tFundo);
      if (rep && !video.paused) { video.pause(); cartao = rep; congelado = { t: rep.tFundo, ate: performance.now() + 2200 }; desenha(rep.tFundo); }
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
    inicia() { video.muted = true; video.playbackRate = vel; video.currentTime = Math.max(0, tIni - 0.3); video.play().catch(() => {}); cancelAnimationFrame(raf); raf = requestAnimationFrame(quadro); },
    para() { cancelAnimationFrame(raf); video.pause(); },
    alterna() { parado = !parado; if (parado) video.pause(); else { congelado = null; video.play().catch(() => {}); } return parado; },
    vaiPara(rep) { congelado = null; parado = false; cartao = null; video.currentTime = Math.max(tIni, rep.tFundo - 1.5); ultimoT = -1; video.play().catch(() => {}); },
    // imagem do fundo de uma repetição (para salvar), reduzida
    async foto(rep, larg = 540) {
      const estava = !video.paused; video.pause();
      await buscaTempo(rep.tFundo); cartao = rep; desenha(rep.tFundo);
      const k = Math.min(1, larg / canvas.width), c = document.createElement('canvas');
      c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
      c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
      if (estava) video.play().catch(() => {});
      return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.78));
    },
  };
}

function linha(ctx, a, b, cor, larg, brilho) {
  ctx.save(); ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineCap = 'round';
  if (brilho) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 6; }
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore();
}
function etiqueta(ctx, x, y, texto, cor, esc, alinhaDireita) {
  ctx.save(); ctx.font = `700 ${17 * esc}px Inter, system-ui, sans-serif`;
  const w = ctx.measureText(texto).width + 16 * esc, h = 28 * esc, bx = alinhaDireita ? x - w : x;
  ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.beginPath(); ctx.roundRect(bx, y - h / 2, w, h, 8 * esc); ctx.fill();
  ctx.strokeStyle = cor; ctx.lineWidth = 2 * esc; ctx.stroke();
  ctx.fillStyle = cor; ctx.textBaseline = 'middle'; ctx.fillText(texto, bx + 8 * esc, y + 1); ctx.restore();
}
