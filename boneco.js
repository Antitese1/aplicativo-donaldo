// Boneco próprio da Ferramenta de Avaliação: vista lateral, olhando para a direita.
// Coordenadas "mundo": x para frente, y para cima, unidade = comprimento da tíbia.

export const COR = {
  corpo: '#e8ecf2',
  contorno: '#8a94a6',
  junta: '#ffffff',
  ok: '#2fe08a',
  ruim: '#ff4d5e',
  ref: 'rgba(255,255,255,0.35)',
  acento: '#5cc8ff',
  ideal: 'rgba(92,200,255,0.30)',
};

const rad = (g) => (g * Math.PI) / 180;
const dirVec = (ang) => [Math.sin(rad(ang)), Math.cos(rad(ang))]; // ângulo a partir da vertical, + para frente

// Monta os pontos a partir de ângulos (cinemática direta)
export function poseDeAngulos(a, L = {}) {
  const l = { canela: 1, coxa: 1, tronco: 1.15, braco: 0.62, antebraco: 0.6, pe: 0.42, ...L };
  const tornozelo = [0, 0.1];
  const [sx, sy] = dirVec(a.canela);
  const joelho = [tornozelo[0] + sx * l.canela, tornozelo[1] + sy * l.canela];
  const [tx, ty] = dirVec(a.coxa);
  const quadril = [joelho[0] + tx * l.coxa, joelho[1] + ty * l.coxa];
  const [bx, by] = dirVec(a.tronco);
  const ombro = [quadril[0] + bx * l.tronco, quadril[1] + by * l.tronco];
  const [ax, ay] = dirVec(a.braco);
  const cotovelo = [ombro[0] + ax * l.braco, ombro[1] + ay * l.braco];
  const punho = [cotovelo[0] + ax * l.antebraco, cotovelo[1] + ay * l.antebraco];
  const [hx, hy] = dirVec(a.tronco * 0.8);
  const cabeca = [ombro[0] + hx * 0.42, ombro[1] + hy * 0.42];
  const calcanhar = [tornozelo[0] - 0.1, (a.calcanhar || 0)];
  const ponta = [tornozelo[0] + l.pe - 0.1, 0];
  return { tornozelo, joelho, quadril, ombro, cotovelo, punho, cabeca, calcanhar, ponta };
}

// Poses-chave do agachamento profundo ideal
export const AGACH_EM_PE = { canela: 0, coxa: 0, tronco: 0, braco: 2 };
export const AGACH_FUNDO = { canela: 36, coxa: -104, tronco: 34, braco: 6 };

const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
export function interpola(a, b, t) {
  const o = {};
  for (const k in a) o[k] = a[k] + (b[k] - a[k]) * ease(t);
  return o;
}

// ---------- desenho ----------
export function criaVista(ctx, P, { pad = 0.12, alvoAltura = null } = {}) {
  // Calcula escala e origem para caber os pontos no canvas
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const xs = Object.values(P).map((p) => p[0]);
  const ys = Object.values(P).map((p) => p[1]);
  const minx = Math.min(...xs) - 0.4, maxx = Math.max(...xs) + 0.4;
  const miny = Math.min(0, ...ys) - 0.1, maxy = (alvoAltura ?? Math.max(...ys)) + 0.35;
  const s = Math.min((W * (1 - 2 * pad)) / (maxx - minx), (H * (1 - 2 * pad)) / (maxy - miny));
  const ox = W / 2 - ((minx + maxx) / 2) * s;
  const oy = H - H * pad + miny * s;
  return { s, tx: (p) => [ox + p[0] * s, oy - p[1] * s], ox, oy };
}

function linha(ctx, a, b, cor, larg, { tracejado = null, brilho = 0 } = {}) {
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.lineWidth = larg;
  ctx.lineCap = 'round';
  if (tracejado) ctx.setLineDash(tracejado);
  if (brilho) { ctx.shadowColor = cor; ctx.shadowBlur = brilho; }
  ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
  ctx.restore();
}

function circulo(ctx, c, r, fill, stroke, lw = 2) {
  ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function seta(ctx, a, b, cor, larg = 4) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const h = larg * 3.2;
  ctx.save();
  ctx.shadowColor = cor; ctx.shadowBlur = 10;
  linha(ctx, a, [b[0] - Math.cos(ang) * h * 0.7, b[1] - Math.sin(ang) * h * 0.7], cor, larg);
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(b[0], b[1]);
  ctx.lineTo(b[0] - h * Math.cos(ang - 0.45), b[1] - h * Math.sin(ang - 0.45));
  ctx.lineTo(b[0] - h * Math.cos(ang + 0.45), b[1] - h * Math.sin(ang + 0.45));
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function rotulo(ctx, p, texto, cor = '#fff', fundo = 'rgba(12,16,22,0.85)', tam = 15) {
  ctx.save();
  ctx.font = `600 ${tam}px Inter, system-ui, sans-serif`;
  const w = ctx.measureText(texto).width + 14, h = tam + 10;
  const x = Math.min(Math.max(p[0], 4), ctx.canvas.width - w - 4);
  const y = Math.min(Math.max(p[1], 4), ctx.canvas.height - h - 4);
  ctx.fillStyle = fundo;
  ctx.strokeStyle = cor; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = cor; ctx.textBaseline = 'middle';
  ctx.fillText(texto, x + 7, y + h / 2 + 1);
  ctx.restore();
}

export function arco(ctx, centro, angIni, angFim, r, cor) {
  // ângulos em graus a partir da vertical (para cima), + para frente; converte p/ canvas
  const c = (g) => rad(g) - Math.PI / 2;
  ctx.save();
  ctx.strokeStyle = cor; ctx.lineWidth = 2.5;
  ctx.fillStyle = cor.replace(')', ',0.15)').replace('rgb(', 'rgba(');
  ctx.beginPath();
  ctx.moveTo(...centro);
  ctx.arc(centro[0], centro[1], r, c(Math.min(angIni, angFim)), c(Math.max(angIni, angFim)));
  ctx.closePath();
  ctx.globalAlpha = 0.18; ctx.fillStyle = cor; ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(centro[0], centro[1], r, c(Math.min(angIni, angFim)), c(Math.max(angIni, angFim)));
  ctx.stroke();
  ctx.restore();
}

// Desenha o boneco. destaque = { tronco:'ruim'|'ok', canela:..., coxa:..., braco:..., calcanhar:... }
export function desenhaBoneco(ctx, P, vista, { destaque = {}, fantasma = false, bastao = true } = {}) {
  const T = vista.tx, s = vista.s;
  const p = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, T(v)]));
  const corSeg = (k) => (destaque[k] === 'ruim' ? COR.ruim : destaque[k] === 'ok' ? COR.ok : null);
  const segs = [
    ['ponta', 'calcanhar', 0.13, 'pe'],
    ['calcanhar', 'tornozelo', 0.13, 'pe'],
    ['tornozelo', 'ponta', 0.13, 'pe'],
    ['tornozelo', 'joelho', 0.22, 'canela'],
    ['joelho', 'quadril', 0.32, 'coxa'],
    ['quadril', 'ombro', 0.46, 'tronco'],
    ['ombro', 'cotovelo', 0.17, 'braco'],
    ['cotovelo', 'punho', 0.14, 'braco'],
  ];
  if (fantasma) {
    for (const [a, b, w] of segs) linha(ctx, p[a], p[b], COR.ideal, w * s);
    circulo(ctx, p.cabeca, 0.25 * s, COR.ideal);
    return;
  }
  // contorno
  for (const [a, b, w] of segs) linha(ctx, p[a], p[b], COR.contorno, w * s + 3);
  circulo(ctx, p.cabeca, 0.25 * s + 1.5, COR.contorno);
  // corpo
  for (const [a, b, w, k] of segs) {
    const c = corSeg(k);
    linha(ctx, p[a], p[b], c || COR.corpo, w * s, { brilho: c ? 18 : 0 });
  }
  circulo(ctx, p.cabeca, 0.25 * s, COR.corpo);
  // linha central (estilo "esqueleto" por dentro)
  for (const [a, b] of [['tornozelo', 'joelho'], ['joelho', 'quadril'], ['quadril', 'ombro'], ['ombro', 'cotovelo'], ['cotovelo', 'punho']])
    linha(ctx, p[a], p[b], 'rgba(20,26,36,0.55)', 2);
  // juntas
  for (const k of ['tornozelo', 'joelho', 'quadril', 'ombro', 'cotovelo', 'punho'])
    circulo(ctx, p[k], 0.05 * s, '#141a24', COR.junta, 2.5);
  if (destaque.calcanhar === 'ruim') circulo(ctx, p.calcanhar, 0.07 * s, null, COR.ruim, 3);
  // bastão (visto de lado = círculo)
  if (bastao) circulo(ctx, p.punho, 0.07 * s, COR.acento, '#0b0f15', 2);
}

// Chão
export function desenhaChao(ctx, vista) {
  const y = vista.tx([0, 0])[1];
  const g = ctx.createLinearGradient(0, y, 0, y + 40);
  g.addColorStop(0, 'rgba(92,200,255,0.25)'); g.addColorStop(1, 'rgba(92,200,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, y, ctx.canvas.width, 40);
  linha(ctx, [0, y], [ctx.canvas.width, y], 'rgba(92,200,255,0.5)', 2);
}

// Animação de demonstração (loop)
export function animaDemo(canvas, { ida = AGACH_EM_PE, volta = AGACH_FUNDO, periodo = 3200 } = {}) {
  const ctx = canvas.getContext('2d');
  let raf, t0 = performance.now();
  const vistaRef = criaVista(ctx, poseDeAngulos(ida), { pad: 0.1 });
  const quadro = (agora) => {
    const t = ((agora - t0) % periodo) / periodo; // 0..1
    const fase = t < 0.5 ? t * 2 : 2 - t * 2; // desce e sobe
    const a = interpola(ida, volta, Math.min(1, fase * 1.15));
    const P = poseDeAngulos(a);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    desenhaChao(ctx, vistaRef);
    // linha de referência vertical sobre os pés (bastão alinhado)
    const topo = vistaRef.tx([P.ponta[0] - 0.12, 3.4]), base = vistaRef.tx([P.ponta[0] - 0.12, 0]);
    linha(ctx, base, topo, COR.ref, 1.5, { tracejado: [6, 6] });
    const fundo = fase > 0.85;
    desenhaBoneco(ctx, P, vistaRef, { destaque: fundo ? { tronco: 'ok', canela: 'ok', coxa: 'ok' } : {} });
    if (fundo) {
      const q = vistaRef.tx(P.quadril), j = vistaRef.tx(P.joelho);
      linha(ctx, [j[0] - 120, j[1]], [j[0] + 40, j[1]], COR.ok, 1.5, { tracejado: [5, 5] });
      rotulo(ctx, [q[0] - 150, q[1] + 18], 'quadril abaixo do joelho', COR.ok);
      const o = vistaRef.tx(P.ombro);
      rotulo(ctx, [o[0] + 30, o[1] + 10], 'tronco paralelo à canela', COR.ok);
    }
    raf = requestAnimationFrame(quadro);
  };
  raf = requestAnimationFrame(quadro);
  return () => cancelAnimationFrame(raf);
}
