// Detecção de pose (MediaPipe, roda no aparelho) + critérios do agachamento profundo
import { PoseLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

let detector = null;
let carregando = null;
let relogio = 0; // timestamps precisam sempre crescer

const comPrazo = (prom, ms, msg) => Promise.race([prom, new Promise((_, erro) => setTimeout(() => erro(new Error(msg)), ms))]);

async function cria(delegate) {
  const vision = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
  return PoseLandmarker.createFromOptions(vision, {
    baseOptions: { modelAssetPath: new URL('./modelos/pose_landmarker_full.task', import.meta.url).href, delegate },
    runningMode: 'VIDEO', numPoses: 1,
    minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5,
  });
}

export function carregaDetector() {
  if (detector) return Promise.resolve(detector);
  if (!carregando) {
    carregando = (async () => {
      try { detector = await comPrazo(cria('GPU'), 45000, 'gpu'); }
      catch { detector = await comPrazo(cria('CPU'), 60000, 'Não consegui carregar a análise. Verifique a internet e tente de novo.'); }
      return detector;
    })();
    carregando.catch(() => { carregando = null; });
  }
  return carregando;
}

// detecção com plano B: se a GPU falhar no aparelho, troca para CPU
async function detecta(video) {
  relogio += 50;
  try { return detector.detectForVideo(video, relogio); }
  catch (e) {
    detector = await cria('CPU');
    relogio += 50;
    return detector.detectForVideo(video, relogio);
  }
}

const buscaTempo = (v, t) => new Promise((ok) => {
  if (Math.abs(v.currentTime - t) < 0.01) return ok(); // já está lá: o iPhone não dispara "seeked"
  const f = () => { v.removeEventListener('seeked', f); clearTimeout(z); ok(); };
  const z = setTimeout(f, 3000);
  v.addEventListener('seeked', f); v.currentTime = t;
});

// Índices MediaPipe por lado
const LADO = {
  esq: { orelha: 7, ombro: 11, cotovelo: 13, punho: 15, quadril: 23, joelho: 25, tornozelo: 27, calcanhar: 29, ponta: 31 },
  dir: { orelha: 8, ombro: 12, cotovelo: 14, punho: 16, quadril: 24, joelho: 26, tornozelo: 28, calcanhar: 30, ponta: 32 },
};

// Lê o vídeo tocando (bem mais rápido que pular quadro a quadro, principalmente no celular)
export async function processaVideo(video, aoProgresso) {
  const det = await carregaDetector();
  const dur = video.duration;
  const W = video.videoWidth, H = video.videoHeight;
  const quadros = [];
  const intervaloMin = 1 / 12; // no máximo ~12 leituras por segundo de vídeo
  let ultimoT = -1;

  let ocupado = false;
  const le = async (t) => {
    if (ocupado || t - ultimoT < intervaloMin) return;
    ocupado = true; ultimoT = t;
    let r;
    try { r = await detecta(video); } finally { ocupado = false; }
    if (r.landmarks && r.landmarks[0]) {
      quadros.push({ t, lm: r.landmarks[0].map((p) => ({ x: p.x * W, y: p.y * H, v: p.visibility ?? 1 })) });
    }
    aoProgresso?.(Math.min(1, t / dur));
  };

  await buscaTempo(video, 0);
  video.muted = true;
  video.playbackRate = dur > 40 ? 2.5 : 2;
  await new Promise((fim) => {
    let acabou = false;
    const termina = () => { if (!acabou) { acabou = true; video.pause(); fim(); } };
    video.onended = termina;
    if ('requestVideoFrameCallback' in video) {
      const cb = (_, meta) => { if (acabou) return; le(meta.mediaTime); video.requestVideoFrameCallback(cb); };
      video.requestVideoFrameCallback(cb);
    } else {
      const loop = () => { if (acabou) return; le(video.currentTime); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
    // segurança: se o navegador não disparar "ended"
    setTimeout(termina, (dur / video.playbackRate) * 1000 + 8000);
    video.play().catch(() => termina());
  });
  video.playbackRate = 1;
  quadros.sort((a, b) => a.t - b.t);
  return { quadros, W, H };
}

// ---------- geometria ----------
const grau = (r) => (r * 180) / Math.PI;
// ângulo do segmento a->b em relação à vertical (para cima). + = inclinado para frente
function angVertical(a, b, frente) {
  const dx = (b.x - a.x) * frente, dy = a.y - b.y; // y da imagem cresce para baixo
  return grau(Math.atan2(dx, dy));
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mediana = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

function suaviza(quadros, raio = 2) {
  return quadros.map((q, i) => {
    const viz = quadros.slice(Math.max(0, i - raio), i + raio + 1);
    return { t: q.t, lm: q.lm.map((_, k) => ({
      x: viz.reduce((s, z) => s + z.lm[k].x, 0) / viz.length,
      y: viz.reduce((s, z) => s + z.lm[k].y, 0) / viz.length,
      v: viz.reduce((s, z) => s + z.lm[k].v, 0) / viz.length,
    })) };
  });
}

export function avaliaAgachamento({ quadros }) {
  if (quadros.length < 8) return { erro: 'Não consegui enxergar o corpo inteiro no vídeo. Grave de novo com o corpo todo aparecendo, de lado, com boa luz.' };
  const Q0 = suaviza(quadros);
  // escolhe o lado mais visível (o que está virado para a câmera)
  const vis = (lado) => Q0.reduce((s, q) => s + Object.values(LADO[lado]).reduce((z, k) => z + q.lm[k].v, 0), 0);
  const lado = vis('esq') >= vis('dir') ? 'esq' : 'dir';
  const I = LADO[lado];
  const pt = (q, nome) => q.lm[I[nome]];

  // para onde a pessoa olha
  const frente = Math.sign(mediana(Q0.map((q) => pt(q, 'ponta').x - pt(q, 'calcanhar').x))) || 1;

  const canelaLen = mediana(Q0.map((q) => dist(pt(q, 'tornozelo'), pt(q, 'joelho'))));

  // ---- ignora o tempo em que a pessoa está se posicionando ----
  // vale só o trecho em que: corpo visível + pés parados + braços erguidos (acima da cabeça o tempo todo,
  // ou à frente na altura dos ombros e subindo na descida, como no vídeo de demonstração)
  const visivel = Q0.map((q) => ['tornozelo', 'joelho', 'quadril', 'ombro'].every((n) => pt(q, n).v > 0.5));
  const bracosErguidos = Q0.map((q) => pt(q, 'punho').y < pt(q, 'ombro').y + canelaLen * 0.35);
  const pesParados = Q0.map((q) => {
    // pés parados: o tornozelo não anda nem para o lado nem para cima/baixo na imagem (vir na direção da câmera)
    const viz = Q0.filter((z) => Math.abs(z.t - q.t) <= 0.5).map((z) => pt(z, 'tornozelo'));
    const xs = viz.map((a) => a.x), ys = viz.map((a) => a.y);
    const canelas = Q0.filter((z) => Math.abs(z.t - q.t) <= 0.5).map((z) => dist(pt(z, 'tornozelo'), pt(z, 'joelho')));
    const mudouTamanho = (Math.max(...canelas) - Math.min(...canelas)) / canelaLen; // chegou mais perto/longe
    return (Math.max(...xs) - Math.min(...xs)) / canelaLen < 0.2
      && (Math.max(...ys) - Math.min(...ys)) / canelaLen < 0.2
      && mudouTamanho < 0.25;
  });
  const exigeBracos = bracosErguidos.filter(Boolean).length >= Q0.length * 0.2;
  const valido = Q0.map((_, i) => visivel[i] && pesParados[i] && (!exigeBracos || bracosErguidos[i]));
  // maior trecho válido (tolera falhas curtas de até 0,6 s)
  let melhorIni = -1, melhorFim = -1, iniT = -1, ultimoOk = -1;
  for (let i = 0; i <= Q0.length; i++) {
    const v = i < Q0.length && valido[i];
    if (v) {
      if (iniT < 0 || Q0[i].t - Q0[ultimoOk].t > 0.6) iniT = i;
      ultimoOk = i;
      if (Q0[i].t - Q0[iniT].t > (melhorFim >= 0 ? Q0[melhorFim].t - Q0[melhorIni].t : -1)) { melhorIni = iniT; melhorFim = i; }
    }
  }
  if (melhorIni < 0 || Q0[melhorFim].t - Q0[melhorIni].t < 1.5) {
    return { erro: 'Não consegui identificar o teste. Fique parado de lado para a câmera, com os braços esticados segurando o bastão e o corpo inteiro aparecendo, e faça o agachamento.' };
  }
  const Q = Q0.slice(melhorIni, melhorFim + 1);
  const base = Q.slice(0, Math.max(3, Math.floor(Q.length * 0.12)));
  const calcBase = mediana(base.map((q) => pt(q, 'calcanhar').y));

  // ---- separa as repetições pelo movimento do quadril ----
  const yq = Q.map((q) => pt(q, 'quadril').y);
  const yEmPe = [...yq].sort((x, y) => x - y)[Math.floor(yq.length * 0.1)];
  const fundura = yq.map((y) => (y - yEmPe) / canelaLen);
  const maxF = Math.max(...fundura);
  const limiar = Math.max(0.35, maxF * 0.55);
  const reps = [];
  let ini = -1;
  for (let i = 0; i <= fundura.length; i++) {
    const dentro = i < fundura.length && fundura[i] > limiar;
    if (dentro && ini < 0) ini = i;
    if (!dentro && ini >= 0) {
      let m = ini; for (let k = ini; k < i; k++) if (fundura[k] > fundura[m]) m = k;
      if (reps.length && Q[m].t - Q[reps[reps.length - 1]].t < 0.8) { if (fundura[m] > fundura[reps[reps.length - 1]]) reps[reps.length - 1] = m; }
      else reps.push(m);
      ini = -1;
    }
  }
  if (!reps.length) { let m = 0; yq.forEach((y, i) => { if (y > yq[m]) m = i; }); reps.push(m); }

  const ctx = { Q, pt, frente, canelaLen, calcBase, I, lado };
  const repeticoes = reps.map((iF, n) => ({ n: n + 1, ...avaliaQuadro(ctx, iF) }));
  // FMS: vale a melhor tentativa. Entre as que passaram/não passaram, a de menos erros
  const erros = (r) => Object.values(r.crit).filter((c) => !c.ok).length;
  const melhor = repeticoes.reduce((a, r) => (erros(r) < erros(a) ? r : a), repeticoes[0]);
  return { ...melhor, repeticoes, lado, frente, indices: I, trecho: [Q[0].t, Q[Q.length - 1].t], quadros: Q, canelaLen, yEmPe, maxF };
}

function avaliaQuadro({ Q, pt, frente, canelaLen, calcBase, I }, iFundo) {
  const F = Q[iFundo];
  const p = (n) => pt(F, n);

  const angCanela = angVertical(p('tornozelo'), p('joelho'), frente);
  const angTronco = angVertical(p('quadril'), p('ombro'), frente);
  const difTronco = angTronco - angCanela; // >0: tronco mais inclinado que a canela
  const coxaAbaixo = (p('quadril').y - p('joelho').y) / canelaLen; // >0: quadril abaixo do joelho
  const angCoxaHoriz = grau(Math.atan2(p('quadril').y - p('joelho').y, Math.abs(p('quadril').x - p('joelho').x)));
  const pontaX = p('ponta').x * frente, calcX = p('calcanhar').x * frente, punhoX = p('punho').x * frente;
  const bastaoFrente = (punhoX - pontaX) / canelaLen; // >0: bastão à frente da ponta do pé
  const calcSubiu = (calcBase - p('calcanhar').y) / canelaLen; // >0: calcanhar saiu do chão
  const angBraco = angVertical(p('ombro'), p('punho'), frente);

  const crit = {
    tronco: { ok: difTronco <= 12, valor: angTronco, ref: angCanela },
    profundidade: { ok: coxaAbaixo > 0.02, valor: angCoxaHoriz },
    bastao: { ok: bastaoFrente <= 0.25, valor: bastaoFrente },
    calcanhar: { ok: calcSubiu < 0.08, valor: calcSubiu },
  };
  const passou = Object.values(crit).every((c) => c.ok);

  const achados = [];
  if (!crit.tronco.ok) achados.push({ tipo: 'ruim', titulo: 'Tronco inclinou demais', musculos: { encurtados: 'panturrilhas (sóleo e gastrocnêmio), flexores do quadril, abdominais', fracos: 'glúteo máximo, eretores da coluna, tibial anterior', riscos: 'dor lombar, distensão de posterior de coxa e virilha' }, texto: `Seu tronco inclinou ${angTronco.toFixed(0)}° à frente, mas a canela ficou em ${angCanela.toFixed(0)}°. O ideal é o tronco paralelo à canela ou mais em pé. Costuma indicar pouca mobilidade de tornozelo/quadril ou falta de controle do core.` });
  else achados.push({ tipo: 'ok', titulo: 'Tronco bem posicionado', texto: `Tronco a ${angTronco.toFixed(0)}° e canela a ${angCanela.toFixed(0)}°: paralelos ou com o tronco mais em pé.` });
  if (!crit.profundidade.ok) achados.push({ tipo: 'ruim', titulo: 'Faltou profundidade', musculos: { encurtados: 'panturrilhas, glúteos e posteriores de coxa', fracos: 'glúteo máximo, quadríceps, estabilizadores do core', riscos: 'sobrecarga na lombar e nos joelhos em agachamentos com carga' }, texto: 'O quadril não desceu abaixo da linha do joelho. A coxa precisa passar da horizontal.' });
  else achados.push({ tipo: 'ok', titulo: 'Boa profundidade', texto: 'O quadril desceu abaixo da linha do joelho.' });
  if (!crit.bastao.ok) achados.push({ tipo: 'ruim', titulo: 'Bastão foi para frente', musculos: { encurtados: 'grande dorsal, redondo maior, peitoral maior e menor', fracos: 'trapézio médio e inferior, romboides, manguito rotador', riscos: 'dor no ombro, tensão cervical, tendinite do bíceps' }, texto: 'Os braços/bastão saíram da linha dos pés. Sinal de pouca mobilidade de ombro ou da coluna torácica.' });
  else achados.push({ tipo: 'ok', titulo: 'Bastão alinhado', texto: 'O bastão ficou acima da linha dos pés.' });
  if (!crit.calcanhar.ok) achados.push({ tipo: 'ruim', titulo: 'Calcanhar saiu do chão', musculos: { encurtados: 'sóleo e gastrocnêmio (panturrilha)', fracos: 'tibial anterior', riscos: 'fascite plantar, tendinite de Aquiles, canelite, dor na frente do joelho' }, texto: 'O calcanhar levantou na descida. Sinal de pouca mobilidade de tornozelo (dorsiflexão).' });
  else achados.push({ tipo: 'ok', titulo: 'Calcanhares no chão', texto: 'Os calcanhares ficaram apoiados o tempo todo.' });

  // pose normalizada para o boneco (x para frente, y para cima, unidade = canela)
  const tornoz = p('tornozelo');
  const norm = (n) => [((pt(F, n).x - tornoz.x) * frente) / canelaLen, (tornoz.y - pt(F, n).y) / canelaLen + 0.1];
  const P = {};
  for (const n of ['tornozelo', 'joelho', 'quadril', 'ombro', 'cotovelo', 'punho', 'calcanhar', 'ponta']) P[n] = norm(n);
  P.cabeca = norm('orelha');
  P.calcanhar[1] = Math.max(0, P.calcanhar[1] - 0.1 + (crit.calcanhar.ok ? 0 : 0));
  P.ponta[1] = Math.max(0, P.ponta[1] - 0.1);

  return {
    tFundo: F.t, quadroFundo: F, iFundo, passou, crit, achados,
    medidas: { angCanela, angTronco, difTronco, coxaAbaixo, angCoxaHoriz, bastaoFrente, calcSubiu, angBraco },
    pose: P,
  };
}
