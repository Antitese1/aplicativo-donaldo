// Laudo em vídeo genérico (testes 2-5): vídeo do aluno + linhas do teste + pausa em cada momento-chave com o cartão.
const VERDE = '#2fe08a', VERMELHO = '#ff4d5e', AMARELO = '#ffc24d';

export function criaReplay2({ canvas, video, r }) {
  const ctx = canvas.getContext('2d');
  const k0 = Math.min(1, 1280 / Math.max(r.W, r.H));
  const W = Math.round(r.W * k0), H = Math.round(r.H * k0), esc = Math.max(W, H) / 1000;
  const CH = Math.round(190 * esc);
  canvas.width = W; canvas.height = H + CH;
  const Q = r.quadros, [tIni, tFim] = r.trecho, moms = r.momentos;
  let ultimoCartao = null;

  function pontos(t) {
    let a = 0, b = Q.length - 1;
    if (t <= Q[0].t) b = 0; else if (t >= Q[b].t) a = b;
    else while (b - a > 1) { const m = (a + b) >> 1; if (Q[m].t <= t) a = m; else b = m; }
    const f = a === b ? 0 : (t - Q[a].t) / (Q[b].t - Q[a].t || 1);
    const P = (i) => { const p = Q[a].lm[i], q = Q[b].lm[i]; return { x: (p.x + (q.x - p.x) * f) * k0, y: (p.y + (q.y - p.y) * f) * k0, v: p.v }; };
    P.k = k0;
    return P;
  }

  function desenha(t, mom) {
    ctx.drawImage(video, 0, 0, W, H);
    ctx.fillStyle = 'rgba(8,12,18,0.22)'; ctx.fillRect(0, 0, W, H);
    if (t >= tIni - 0.3 && t <= tFim + 0.3) {
      try { r.desenha(ctx, pontos(t), esc, t, mom); } catch (e) { /* quadro sem pose */ }
    }
    if (mom) ultimoCartao = mom;
    ctx.fillStyle = '#0f151d'; ctx.fillRect(0, H, W, CH);
    const pad = 22 * esc;
    if (!ultimoCartao) {
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = `600 ${19 * esc}px Inter, sans-serif`;
      ctx.fillText('O vídeo para no melhor momento de cada', pad, H + 70 * esc);
      ctx.fillText('tentativa e mostra o resultado aqui.', pad, H + 100 * esc);
      return;
    }
    const m = ultimoCartao, cor = m.nota >= 3 ? VERDE : m.nota === 2 ? AMARELO : VERMELHO;
    ctx.fillStyle = cor; ctx.font = `800 ${21 * esc}px Inter, sans-serif`;
    ctx.fillText(m.titulo, pad, H + pad + 18 * esc);
    m.itens.forEach(([nome, ok, txt], i) => {
      const y = H + pad + 58 * esc + i * 32 * esc;
      ctx.fillStyle = ok ? VERDE : VERMELHO; ctx.font = `800 ${18 * esc}px Inter, sans-serif`;
      ctx.fillText(ok ? '✓' : '✕', pad, y);
      ctx.fillStyle = '#fff'; ctx.font = `700 ${17 * esc}px Inter, sans-serif`;
      ctx.fillText(nome, pad + 26 * esc, y);
      const wn = ctx.measureText(nome).width;
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = `500 ${17 * esc}px Inter, sans-serif`;
      ctx.fillText(txt, pad + 26 * esc + Math.max(wn + 14 * esc, 0), y);
    });
  }

  let jaDesenhado = null;
  let raf = 0, ultimoT = -1, congelado = null, parado = false, vel = 0.8;
  function quadro() {
    const t = video.currentTime;
    // economia de bateria: imagem parada (pausado ou congelado) não é redesenhada 60x por segundo
    const chave = congelado ? 'c' + congelado.t : video.paused ? 'p' + t : null;
    if (chave && chave === jaDesenhado) {
      if (congelado && performance.now() > congelado.ate && !parado) { congelado = null; video.play().catch(() => {}); }
      raf = requestAnimationFrame(quadro); return;
    }
    jaDesenhado = chave;
    if (congelado) {
      desenha(congelado.t, congelado.m);
      if (performance.now() > congelado.ate && !parado) { congelado = null; video.play().catch(() => {}); }
    } else {
      const m = moms.find((x) => ultimoT >= 0 && ultimoT < x.t && t >= x.t);
      if (m && !video.paused) {
        video.pause();
        congelado = { m, t: m.t, ate: performance.now() + 2800 };
        desenha(m.t, m);
      } else desenha(t, null);
      if (t >= tFim || video.ended) { video.currentTime = Math.max(0, tIni); ultimoT = -1; ultimoCartao = null; if (!parado) video.play().catch(() => {}); }
      else ultimoT = t;
    }
    raf = requestAnimationFrame(quadro);
  }

  return {
    inicia() {
      video.muted = true; video.playbackRate = vel;
      video.currentTime = Math.max(0, tIni); ultimoT = -1; ultimoCartao = null;
      video.play().catch(() => {});
      cancelAnimationFrame(raf); raf = requestAnimationFrame(quadro);
    },
    para() { cancelAnimationFrame(raf); video.pause(); },
    alterna() { parado = !parado; if (parado) video.pause(); else { congelado = null; video.play().catch(() => {}); } return parado; },
    velocidade(v) { vel = v; video.playbackRate = v; },
    vaiPara(m) { congelado = null; parado = false; video.currentTime = Math.max(tIni, m.t - 1.5); ultimoT = -1; video.play().catch(() => {}); },
    async foto(m) {
      video.pause();
      await new Promise((ok) => { const z = setTimeout(ok, 3000); video.onseeked = () => { clearTimeout(z); ok(); }; video.currentTime = m.t; });
      desenha(m.t, m);
      const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
      c.getContext('2d').drawImage(canvas, 0, 0); return c;
    },
  };
}
