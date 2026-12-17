// Laudo em vídeo: o vídeo do aluno com linhas que acompanham o corpo
// + boneco ideal no canto, sincronizado com a fase do movimento.
import { poseDeAngulos, AGACH_EM_PE, AGACH_FUNDO, criaVista, desenhaBoneco, desenhaChao, COR } from './boneco.js';

const AZUL = '#5cc8ff', VERDE = '#2fe08a', VERMELHO = '#ff4d5e', BRANCO = 'rgba(255,255,255,.9)';
const grau = (r) => (r * 180) / Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function criaReplay({ canvas, video, r }) {
  const ctx = canvas.getContext('2d');
  const esc0 = Math.min(1, 1280 / Math.max(r.W, r.H));
  const W = Math.round(r.W * esc0), H = Math.round(r.H * esc0), esc = Math.max(W, H) / 1000;
  const CH = Math.round(205 * esc); // faixa do resultado, embaixo do vídeo
  canvas.width = W; canvas.height = H + CH;
  let ultimoCartao = null;
  const Q = r.quadros, I = r.indices, frente = r.frente;
  const reps = r.repeticoes;
  const [tIni, tFim] = r.trecho;

  // ---- pontos interpolados no tempo t ----
  function pontos(t) {
    if (t <= Q[0].t || t >= Q[Q.length - 1].t) {
      const q = t <= Q[0].t ? Q[0] : Q[Q.length - 1];
      return (n) => ({ x: q.lm[I[n]].x * esc0, y: q.lm[I[n]].y * esc0 });
    }
    let a = 0, b = Q.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (Q[m].t <= t) a = m; else b = m; }
    const k = (t - Q[a].t) / (Q[b].t - Q[a].t || 1);
    return (n) => {
      const p = Q[a].lm[I[n]], q = Q[b].lm[I[n]];
      return { x: (p.x + (q.x - p.x) * k) * esc0, y: (p.y + (q.y - p.y) * k) * esc0 };
    };
  }
  const angV = (a, b) => grau(Math.atan2((b.x - a.x) * frente, a.y - b.y));

  // ---- boneco ideal (quadro no canto) ----
  let iw = Math.round(W * 0.36), ih = Math.round(iw * 1.3);
  if (ih > H * 0.6) { ih = Math.round(H * 0.6); iw = Math.round(ih / 1.3); }
  const ic = document.createElement('canvas'); ic.width = iw * 2; ic.height = ih * 2;
  const ictx = ic.getContext('2d');
  const vistaIdeal = criaVista(ictx, poseDeAngulos(AGACH_EM_PE), { pad: 0.08 });

  function desenhaIdeal(fase) {
    const a = {};
    for (const k in AGACH_EM_PE) a[k] = AGACH_EM_PE[k] + (AGACH_FUNDO[k] - AGACH_EM_PE[k]) * fase;
    const P = poseDeAngulos(a);
    ictx.clearRect(0, 0, ic.width, ic.height);
    ictx.fillStyle = 'rgba(11,15,21,0.82)';
    ictx.beginPath(); ictx.roundRect(0, 0, ic.width, ic.height, 28); ictx.fill();
    desenhaChao(ictx, vistaIdeal);
    const T = vistaIdeal.tx;
    // prumo
    linha(ictx, T([P.tornozelo[0], 0]), T([P.tornozelo[0], 3.6]), 'rgba(255,255,255,.35)', 2, [8, 8]);
    // linha da canela e do tronco (paralelas no ideal)
    const ext = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    linha(ictx, T(P.tornozelo), T(ext(P.tornozelo, P.joelho, 1.7)), AZUL, 5);
    desenhaBoneco(ictx, P, vistaIdeal, { destaque: fase > 0.6 ? { tronco: 'ok', coxa: 'ok' } : {} });
    if (fase > 0.4) linha(ictx, T(P.quadril), T(ext(P.quadril, P.ombro, 1.35)), VERDE, 5);
  }

  // ---- desenho de um quadro ----
  function desenha(t, cartao) {
    ctx.drawImage(video, 0, 0, W, H);
    ctx.fillStyle = 'rgba(8,12,18,0.18)'; ctx.fillRect(0, 0, W, H);
    const dentro = t >= tIni - 0.2 && t <= tFim + 0.2;
    if (dentro) {
      const p = pontos(t);
      const tor = p('tornozelo'), joe = p('joelho'), qua = p('quadril'), omb = p('ombro'), pun = p('punho');
      const fase = clamp((qua.y / esc0 - r.yEmPe) / r.canelaLen / r.maxF, 0, 1);
      const aCan = angV(tor, joe), aTro = angV(qua, omb);
      // boneco ideal sincronizado
      desenhaIdeal(fase);
      const ix = frente > 0 ? W - iw - 14 * esc : 14 * esc, iy = 14 * esc;
      ctx.save();
      if (frente < 0) { ctx.translate(ix + iw, iy); ctx.scale(-1, 1); ctx.drawImage(ic, 0, 0, iw, ih); }
      else ctx.drawImage(ic, ix, iy, iw, ih);
      ctx.restore();
      ctx.fillStyle = VERDE; ctx.font = `800 ${16 * esc}px Inter, sans-serif`;
      ctx.fillText('IDEAL', ix + 12 * esc, iy + 26 * esc);
      ctx.fillStyle = BRANCO; ctx.font = `700 ${16 * esc}px Inter, sans-serif`;
      ctx.fillText('VOCÊ', frente > 0 ? 16 * esc : W - 70 * esc, 34 * esc);
      const descendo = fase > 0.45;
      const troOk = aTro - aCan <= 12, profOk = qua.y > joe.y + 0.02 * r.canelaLen * esc0;
      const ext = (a, b, f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });

      // prumo (vertical no tornozelo)
      linha(ctx, [tor.x, tor.y], [tor.x, Math.max(0, pun.y - 40 * esc)], 'rgba(255,255,255,.45)', 2 * esc, [10 * esc, 10 * esc]);
      // onde o tronco deveria estar: paralelo à canela, saindo do quadril
      if (descendo) {
        const L = Math.hypot(omb.x - qua.x, omb.y - qua.y);
        const d = { x: Math.sin((aCan * Math.PI) / 180) * frente, y: -Math.cos((aCan * Math.PI) / 180) };
        linha(ctx, [qua.x, qua.y], [qua.x + d.x * L * 1.3, qua.y + d.y * L * 1.3], 'rgba(92,200,255,.75)', 3 * esc, [12 * esc, 9 * esc]);
      }
      // horizontal no joelho perto do fundo
      if (fase > 0.6) {
        const c = r.canelaLen * esc0;
        linha(ctx, [joe.x - c * 1.6, joe.y], [joe.x + c * 0.6, joe.y], profOk ? VERDE : VERMELHO, 2.5 * esc, [9 * esc, 8 * esc]);
      }
      // canela (estendida) e tronco (estendido), coxa
      const e1 = ext(tor, joe, 1.6), e2 = ext(qua, omb, 1.35);
      linha(ctx, [tor.x, tor.y], [e1.x, e1.y], AZUL, 6 * esc, null, true);
      linha(ctx, [joe.x, joe.y], [qua.x, qua.y], descendo ? (profOk ? VERDE : VERMELHO) : BRANCO, 6 * esc, null, true);
      linha(ctx, [qua.x, qua.y], [e2.x, e2.y], descendo ? (troOk ? VERDE : VERMELHO) : BRANCO, 6 * esc, null, true);
      linha(ctx, [omb.x, omb.y], [pun.x, pun.y], 'rgba(255,255,255,.7)', 4 * esc, null);
      for (const k of [tor, joe, qua, omb, pun]) {
        ctx.beginPath(); ctx.arc(k.x, k.y, 7 * esc, 0, 7);
        ctx.fillStyle = '#0b0f15'; ctx.fill(); ctx.lineWidth = 3 * esc; ctx.strokeStyle = '#fff'; ctx.stroke();
      }
      // números ao vivo
      const lado = -frente; // rótulos para trás do corpo
      etiqueta(ctx, omb.x + lado * 30 * esc, omb.y - 10 * esc, `Tronco ${Math.round(aTro)}°`, descendo ? (troOk ? VERDE : VERMELHO) : BRANCO, esc, lado < 0);
      etiqueta(ctx, joe.x + frente * 26 * esc, joe.y - 30 * esc, `Canela ${Math.round(aCan)}°`, AZUL, esc, frente < 0);

    }
    if (cartao) ultimoCartao = cartao;
    ctx.fillStyle = '#0f151d'; ctx.fillRect(0, H, W, CH);
    if (ultimoCartao) desenhaCartao(ultimoCartao);
    else {
      ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.font = `600 ${19 * esc}px Inter, sans-serif`;
      ctx.fillText('O vídeo para no ponto mais fundo', 22 * esc, H + 70 * esc);
      ctx.fillText('de cada repetição e mostra o resultado aqui.', 22 * esc, H + 100 * esc);
    }
  }

  function desenhaCartao(rep) {
    const itens = [
      ['Tronco', rep.crit.tronco.ok, rep.crit.tronco.ok ? 'paralelo à canela' : 'inclinou demais'],
      ['Profundidade', rep.crit.profundidade.ok, rep.crit.profundidade.ok ? 'quadril abaixo do joelho' : 'faltou descer'],
      ['Calcanhar', rep.crit.calcanhar.ok, rep.crit.calcanhar.ok ? 'no chão' : 'saiu do chão'],
      ['Bastão', rep.crit.bastao.ok, rep.crit.bastao.ok ? 'alinhado aos pés' : 'foi para frente'],
    ];
    const lh = 30 * esc, pad = 16 * esc;
    const x = 6 * esc, y = H;
    ctx.fillStyle = rep.passou ? VERDE : VERMELHO;
    ctx.font = `800 ${21 * esc}px Inter, sans-serif`;
    ctx.fillText(`Repetição ${rep.n}: ${rep.passou ? 'dentro do ideal' : 'precisa melhorar'}`, x + pad, y + pad + 20 * esc);
    itens.forEach(([nome, ok, txt], i) => {
      const yy = y + pad + 34 * esc + (i + 0.75) * lh;
      ctx.fillStyle = ok ? VERDE : VERMELHO; ctx.font = `800 ${18 * esc}px Inter, sans-serif`;
      ctx.fillText(ok ? '✓' : '✕', x + pad, yy);
      ctx.fillStyle = '#fff'; ctx.font = `700 ${18 * esc}px Inter, sans-serif`;
      ctx.fillText(nome, x + pad + 26 * esc, yy);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = `500 ${18 * esc}px Inter, sans-serif`;
      ctx.fillText(txt, x + pad + 160 * esc, yy);
    });
  }

  // ---- reprodução com pausa em cada repetição ----
  let jaDesenhado = null;
  let raf = 0, ultimoT = -1, congelado = null, parado = false, velocidade = 0.6;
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
      desenha(congelado.t, congelado.rep);
      if (performance.now() > congelado.ate && !parado) { congelado = null; video.play().catch(() => {}); }
    } else {
      const rep = reps.find((x) => ultimoT >= 0 && ultimoT < x.tFundo && t >= x.tFundo);
      if (rep && !video.paused) {
        video.pause();
        congelado = { rep, t: rep.tFundo, ate: performance.now() + 2600 };
        desenha(rep.tFundo, rep);
      } else desenha(t, null);
      if (t >= tFim + 0.4 || video.ended) { video.currentTime = Math.max(0, tIni - 0.3); ultimoT = -1; if (!parado) video.play().catch(() => {}); }
      else ultimoT = t;
    }
    raf = requestAnimationFrame(quadro);
  }

  function inicia() {
    video.muted = true; video.playbackRate = velocidade;
    video.currentTime = Math.max(0, tIni - 0.3);
    video.play().catch(() => {});
    cancelAnimationFrame(raf); raf = requestAnimationFrame(quadro);
  }

  return {
    inicia,
    para() { cancelAnimationFrame(raf); video.pause(); },
    alterna() {
      parado = !parado;
      if (parado) video.pause(); else { congelado = null; video.play().catch(() => {}); }
      return parado;
    },
    velocidade(v) { velocidade = v; video.playbackRate = v; },
    vaiPara(rep) {
      congelado = null; parado = false;
      video.currentTime = Math.max(tIni, rep.tFundo - 1.4); ultimoT = -1;
      video.play().catch(() => {});
    },
    // imagem do ponto mais fundo de uma repetição (para salvar)
    async foto(rep) {
      video.pause();
      await new Promise((ok) => {
        if (Math.abs(video.currentTime - rep.tFundo) < 0.01) return ok();
        const z = setTimeout(ok, 3000);
        video.onseeked = () => { clearTimeout(z); ok(); };
        video.currentTime = rep.tFundo;
      });
      desenha(rep.tFundo, rep);
      const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
      c.getContext('2d').drawImage(canvas, 0, 0);
      return c;
    },
  };
}

function linha(ctx, a, b, cor, larg, tracejado, brilho) {
  ctx.save();
  ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineCap = 'round';
  if (tracejado) ctx.setLineDash(tracejado);
  if (brilho) { ctx.shadowColor = cor; ctx.shadowBlur = 12; }
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  ctx.restore();
}

function etiqueta(ctx, x, y, texto, cor, esc, alinhaDireita) {
  ctx.save();
  ctx.font = `700 ${17 * esc}px Inter, sans-serif`;
  const w = ctx.measureText(texto).width + 16 * esc, h = 28 * esc;
  const bx = alinhaDireita ? x - w : x;
  ctx.fillStyle = 'rgba(11,15,21,0.85)';
  ctx.beginPath(); ctx.roundRect(bx, y - h / 2, w, h, 8 * esc); ctx.fill();
  ctx.strokeStyle = cor; ctx.lineWidth = 1.5 * esc; ctx.stroke();
  ctx.fillStyle = cor; ctx.textBaseline = 'middle';
  ctx.fillText(texto, bx + 8 * esc, y + 1);
  ctx.restore();
}
