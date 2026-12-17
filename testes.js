// Análise dos testes 2-5 (ombro, perna estendida, tornozelo, sentar e alcançar)
// Entrada: { quadros:[{t, lm:[{x,y,v}]}], W, H }, perfil {sexo:'M'|'F', idade, altura}
// Saída: { nota, titulo, resumo, medidas[], achados[], momentos[], trecho, quadros, desenha(ctx, P, esc, t, momento) }

const L = { nariz: 0, ombroE: 11, ombroD: 12, cotE: 13, cotD: 14, punE: 15, punD: 16, dedoE: 19, dedoD: 20,
  quaE: 23, quaD: 24, joeE: 25, joeD: 26, torE: 27, torD: 28, calE: 29, calD: 30, ponE: 31, ponD: 32 };
const grau = (r) => (r * 180) / Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const med = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const mediana = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] ?? 0; };
const VERDE = '#2fe08a', VERMELHO = '#ff4d5e', AMARELO = '#ffc24d', AZUL = '#5cc8ff', BRANCO = 'rgba(255,255,255,.9)';
const corNota = (n) => (n >= 3 ? VERDE : n === 2 ? AMARELO : VERMELHO);

// ângulo (graus) entre dois vetores
function angEntre(a1, a2, b1, b2) {
  const u = { x: a2.x - a1.x, y: a2.y - a1.y }, v = { x: b2.x - b1.x, y: b2.y - b1.y };
  const c = (u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1);
  return grau(Math.acos(Math.max(-1, Math.min(1, c))));
}
// ângulo do segmento a->b em relação à vertical (para cima), positivo para "frente"
const angVert = (a, b, frente) => grau(Math.atan2((b.x - a.x) * frente, a.y - b.y));

export function suaviza(quadros, raio = 2) {
  return quadros.map((q, i) => {
    const ini = Math.max(0, i - raio), fim = Math.min(quadros.length - 1, i + raio);
    const lm = q.lm.map((_, k) => {
      let x = 0, y = 0, v = 0, n = 0;
      for (let j = ini; j <= fim; j++) { const p = quadros[j].lm[k]; x += p.x; y += p.y; v += p.v; n++; }
      return { x: x / n, y: y / n, v: v / n };
    });
    return { t: q.t, lm };
  });
}

// agrupa quadros consecutivos que satisfazem cond em episódios (tolera buracos curtos)
function episodios(Q, cond, { minDur = 0.4, buraco = 0.35 } = {}) {
  const eps = []; let atual = null;
  Q.forEach((q, i) => {
    const c = cond(q, i);
    if (c) {
      if (atual && q.t - Q[atual.fim].t <= buraco && atual.chave === c) atual.fim = i;
      else { if (atual) eps.push(atual); atual = { ini: i, fim: i, chave: c }; }
    }
  });
  if (atual) eps.push(atual);
  return eps.filter((e) => Q[e.fim].t - Q[e.ini].t >= minDur);
}

const NOMES_LADO = { E: 'esquerdo', D: 'direito' };
const NOMES_F = { E: 'esquerda', D: 'direita' };

// ---------------------------------------------------------------- OMBRO (costas)
export function avaliaOmbro({ quadros }, perfil = {}) {
  const Q = suaviza(quadros, 2);
  const mao = mediana(Q.map((q) => {
    const om = med(q.lm[L.ombroE], q.lm[L.ombroD]), to = med(q.lm[L.torE], q.lm[L.torD]);
    return (Math.abs(to.y - om.y) * 0.108) / 0.779;
  }));
  // quadro de alcance: um cotovelo acima do ombro, outro abaixo, punhos perto do meio das costas
  const chave = (q) => {
    const p = q.lm, om = med(p[L.ombroE], p[L.ombroD]), larg = dist(p[L.ombroE], p[L.ombroD]);
    const perto = Math.abs(p[L.punE].x - om.x) < larg * 0.9 && Math.abs(p[L.punD].x - om.x) < larg * 0.9;
    if (!perto) return null;
    if (p[L.cotE].y < p[L.ombroE].y && p[L.cotD].y > p[L.ombroD].y) return 'E';
    if (p[L.cotD].y < p[L.ombroD].y && p[L.cotE].y > p[L.ombroE].y) return 'D';
    return null;
  };
  const eps = episodios(Q, chave, { minDur: 0.5 });
  if (!eps.length) return { erro: 'Não encontrei o movimento do ombro. Grave de costas, com o corpo inteiro aparecendo, levando uma mão por cima e a outra por baixo nas costas.' };
  const cm = perfil.altura ? (perfil.altura * 0.108) / mao : null; // cm por pixel
  const momentos = eps.map((e, k) => {
    let melhor = null;
    for (let i = e.ini; i <= e.fim; i++) {
      const d = dist(Q[i].lm[L.punE], Q[i].lm[L.punD]);
      if (!melhor || d < melhor.d) melhor = { d, i };
    }
    const maos = melhor.d / mao;
    const nota = maos <= 1 ? 3 : maos <= 1.5 ? 2 : 1;
    const lado = e.chave;
    return {
      n: k + 1, t: Q[melhor.i].t, lado, nota, maos, cmDist: cm ? melhor.d * cm : null, passou: nota === 3,
      titulo: `Ombro ${NOMES_LADO[lado]} (mão ${NOMES_F[lado]} por cima)`,
      itens: [
        ['Distância entre os punhos', nota === 3, `${maos.toFixed(1).replace('.', ',')} palmo${maos >= 1.95 ? 's' : ''}${cm ? ` (${Math.round(melhor.d * cm)} cm)` : ''}`],
        ['Nota deste lado', nota === 3, nota === 3 ? 'até 1 palmo: excelente' : nota === 2 ? 'até 1,5 palmo: bom' : 'mais de 1,5 palmo: limitado'],
      ],
    };
  });
  // melhor tentativa de cada lado
  const lados = {};
  for (const m of momentos) if (!lados[m.lado] || m.maos < lados[m.lado].maos) lados[m.lado] = m;
  const notas = Object.values(lados).map((m) => m.nota);
  const nota = Math.min(...notas);
  const achados = [];
  for (const m of Object.values(lados)) {
    achados.push(m.nota === 3
      ? { tipo: 'ok', titulo: `Ombro ${NOMES_LADO[m.lado]}: boa mobilidade`, texto: `Os punhos ficaram a ${m.maos.toFixed(1).replace('.', ',')} palmo de distância.` }
      : { tipo: m.nota === 2 ? 'alerta' : 'ruim', titulo: `Ombro ${NOMES_LADO[m.lado]}: mobilidade ${m.nota === 2 ? 'reduzida' : 'limitada'}`,
        texto: `Os punhos ficaram a ${m.maos.toFixed(1).replace('.', ',')} palmos de distância.`,
        musculos: { encurtados: 'peitoral menor, grande dorsal, redondo maior', fracos: 'trapézio inferior, romboides, rotadores externos (manguito)', riscos: 'dor no ombro, impacto subacromial em exercícios acima da cabeça' } });
  }
  if (lados.E && lados.D && Math.abs(lados.E.maos - lados.D.maos) > 0.5) achados.push({ tipo: 'alerta', titulo: 'Diferença entre os lados', texto: 'Um ombro está bem mais solto que o outro. Vale trabalhar mais o lado mais preso.' });
  if (!lados.E || !lados.D) achados.push({ tipo: 'alerta', titulo: 'Só um lado foi analisado', texto: 'Para o resultado completo, faça dos dois lados no mesmo vídeo.' });
  const medidas = ['E', 'D'].filter((s) => lados[s]).map((s) => ({ rotulo: `lado ${NOMES_LADO[s]}`, valor: `${lados[s].maos.toFixed(1).replace('.', ',')} palmo`, cor: corNota(lados[s].nota) }));
  medidas.push({ rotulo: 'palmo (sua mão)', valor: cm ? `${Math.round(perfil.altura * 0.108)} cm` : '—', cor: BRANCO });
  return {
    nota, momentos, medidas, achados, quadros: Q,
    trecho: [Q[eps[0].ini].t - 1.2, Q[eps[eps.length - 1].fim].t + 0.8],
    legenda: [[VERDE, 'até 1 palmo'], [AMARELO, 'até 1,5 palmo'], [VERMELHO, 'mais de 1,5']],
    desenha(ctx, P, esc, t, m) {
      const pe = P(L.punE), pd = P(L.punD), maos = dist(pe, pd) / (mao * P.k);
      const n = maos <= 1 ? 3 : maos <= 1.5 ? 2 : 1;
      const alcance = chave({ lm: [...Array(33)].map((_, i) => P(i)) });
      for (const [o, c, p] of [[L.ombroE, L.cotE, L.punE], [L.ombroD, L.cotD, L.punD]]) {
        linha(ctx, P(o), P(c), BRANCO, 5 * esc); linha(ctx, P(c), P(p), BRANCO, 5 * esc);
      }
      linha(ctx, P(L.ombroE), P(L.ombroD), 'rgba(255,255,255,.5)', 3 * esc, [8 * esc, 8 * esc]);
      if (alcance || m) {
        linha(ctx, pe, pd, corNota(n), 6 * esc, [10 * esc, 7 * esc], true);
        const c = med(pe, pd);
        etiqueta(ctx, c.x + 24 * esc, c.y, `${maos.toFixed(1).replace('.', ',')} palmo`, corNota(n), esc);
      }
      for (const k of [L.ombroE, L.ombroD, L.cotE, L.cotD]) ponto(ctx, P(k), esc);
      for (const k of [pe, pd]) ponto(ctx, k, esc * 1.5, alcance || m ? corNota(n) : '#fff');
    },
  };
}

// ---------------------------------------------------------------- PERNA ESTENDIDA (deitado, lateral)
export function avaliaPerna({ quadros }, perfil = {}) {
  const Q = suaviza(quadros, 2);
  // ângulo de cada perna (quadril->tornozelo) em relação à outra
  const ang = (q, s) => {
    const o = s === 'E' ? 'D' : 'E', p = q.lm;
    return angEntre(p[L['qua' + o]], p[L['tor' + o]], p[L['qua' + s]], p[L['tor' + s]]);
  };
  const deitado = (q) => {
    const p = q.lm, om = med(p[L.ombroE], p[L.ombroD]), qu = med(p[L.quaE], p[L.quaD]);
    return Math.abs(om.y - qu.y) < Math.abs(om.x - qu.x) * 0.6;
  };
  const chave = (q) => {
    if (!deitado(q)) return null;
    const p = q.lm, aE = ang(q, 'E'), aD = ang(q, 'D');
    if (Math.max(aE, aD) < 25) return null;
    // a perna que sobe é a de tornozelo mais alto
    return p[L.torE].y < p[L.torD].y ? 'E' : 'D';
  };
  const eps = episodios(Q, chave, { minDur: 0.5 });
  if (!eps.length) return { erro: 'Não encontrei a elevação da perna. Grave de lado, deitado de barriga para cima, com o corpo inteiro aparecendo.' };
  const momentos = eps.map((e, k) => {
    const s = e.chave, o = s === 'E' ? 'D' : 'E';
    let melhor = null;
    for (let i = e.ini; i <= e.fim; i++) { const a = ang(Q[i], s); if (!melhor || a > melhor.a) melhor = { a, i }; }
    const p = Q[melhor.i].lm;
    // linha vertical do tornozelo que subiu cruzando a perna do chão: 0 = quadril, 1 = joelho
    const hq = p[L['qua' + o]], kj = p[L['joe' + o]], ta = p[L['tor' + s]];
    const pos = (ta.x - hq.x) / ((kj.x - hq.x) || 1);
    const nota = pos <= 0.5 ? 3 : pos <= 1.0 ? 2 : 1;
    const joeChao = angEntre(p[L['joe' + o]], p[L['qua' + o]], p[L['joe' + o]], p[L['tor' + o]]);
    const joeSobe = angEntre(p[L['joe' + s]], p[L['qua' + s]], p[L['joe' + s]], p[L['tor' + s]]);
    return {
      n: k + 1, t: Q[melhor.i].t, lado: s, nota, ang: melhor.a, pos, passou: nota === 3, joeChao, joeSobe,
      titulo: `Perna ${NOMES_F[s]}: ${Math.round(melhor.a)}° de elevação`,
      itens: [
        ['Altura do tornozelo', nota === 3, nota === 3 ? 'passou do meio da coxa' : nota === 2 ? 'entre o meio da coxa e o joelho' : 'abaixo do joelho'],
        ['Perna que sobe esticada', joeSobe > 160, joeSobe > 160 ? 'sim' : 'dobrou o joelho'],
        ['Perna do chão esticada', joeChao > 160, joeChao > 160 ? 'sim' : 'dobrou o joelho'],
      ],
    };
  });
  const lados = {};
  for (const m of momentos) if (!lados[m.lado] || m.ang > lados[m.lado].ang) lados[m.lado] = m;
  const nota = Math.min(...Object.values(lados).map((m) => m.nota));
  const achados = [];
  for (const m of Object.values(lados)) {
    achados.push(m.nota === 3
      ? { tipo: 'ok', titulo: `Perna ${NOMES_F[m.lado]}: boa flexibilidade`, texto: `Elevou ${Math.round(m.ang)}°, passando do meio da coxa.` }
      : { tipo: m.nota === 2 ? 'alerta' : 'ruim', titulo: `Perna ${NOMES_F[m.lado]}: posterior ${m.nota === 2 ? 'um pouco encurtado' : 'encurtado'}`, texto: `Elevou ${Math.round(m.ang)}°.`,
        musculos: { encurtados: 'posteriores de coxa (isquiotibiais), panturrilha, flexores do quadril da perna de baixo', fracos: 'core (estabilidade da pelve), flexores do quadril', riscos: 'distensão de posterior de coxa, dor lombar' } });
    if (m.joeChao <= 160) achados.push({ tipo: 'alerta', titulo: 'A perna de baixo dobrou', texto: 'Mantenha a perna do chão esticada e encostada no chão. Isso pode indicar flexor do quadril encurtado.' });
  }
  if (lados.E && lados.D && Math.abs(lados.E.ang - lados.D.ang) > 10) achados.push({ tipo: 'alerta', titulo: 'Diferença entre as pernas', texto: `Diferença de ${Math.round(Math.abs(lados.E.ang - lados.D.ang))}° entre os lados.` });
  const medidas = ['E', 'D'].filter((s) => lados[s]).map((s) => ({ rotulo: `perna ${NOMES_F[s]}`, valor: `${Math.round(lados[s].ang)}°`, cor: corNota(lados[s].nota) }));
  return {
    nota, momentos, medidas, achados, quadros: Q,
    trecho: [Q[eps[0].ini].t - 1.2, Q[eps[eps.length - 1].fim].t + 0.8],
    legenda: [[VERDE, 'passou do meio da coxa'], [AMARELO, 'entre meio da coxa e joelho'], [VERMELHO, 'abaixo do joelho']],
    desenha(ctx, P, esc, t, m) {
      const pts = { lm: [...Array(33)].map((_, i) => P(i)) };
      const s = chave(pts) || m?.lado; if (!s) { for (const x of ['E', 'D']) perna(ctx, P, x, BRANCO, esc); return; }
      const o = s === 'E' ? 'D' : 'E';
      const hq = P(L['qua' + o]), kj = P(L['joe' + o]), ta = P(L['tor' + s]);
      const meio = med(hq, kj);
      const pos = (ta.x - hq.x) / ((kj.x - hq.x) || 1), n = pos <= 0.5 ? 3 : pos <= 1 ? 2 : 1;
      // marcas na perna do chão: meio da coxa e joelho
      perna(ctx, P, o, 'rgba(255,255,255,.75)', esc);
      for (const [pt, txt] of [[meio, 'meio da coxa'], [kj, 'joelho']]) {
        linha(ctx, { x: pt.x, y: pt.y - 14 * esc }, { x: pt.x, y: pt.y + 14 * esc }, AZUL, 4 * esc);
        etiqueta(ctx, pt.x - 30 * esc, pt.y + 34 * esc, txt, AZUL, esc * 0.8);
      }
      // linha vertical do tornozelo que subiu
      linha(ctx, ta, { x: ta.x, y: hq.y }, corNota(n), 4 * esc, [10 * esc, 8 * esc], true);
      perna(ctx, P, s, corNota(n), esc, true);
      const a = angEntre(hq, P(L['tor' + o]), P(L['qua' + s]), ta);
      etiqueta(ctx, P(L['joe' + s]).x + 26 * esc, P(L['joe' + s]).y, `${Math.round(a)}°`, corNota(n), esc);
    },
  };
}
function perna(ctx, P, s, cor, esc, brilho) {
  linha(ctx, P(L['qua' + s]), P(L['joe' + s]), cor, 6 * esc, null, brilho);
  linha(ctx, P(L['joe' + s]), P(L['tor' + s]), cor, 6 * esc, null, brilho);
  for (const k of ['qua', 'joe', 'tor']) ponto(ctx, P(L[k + s]), esc);
}

// ---------------------------------------------------------------- TORNOZELO (semiajoelhado, lateral)
export function avaliaTornozelo({ quadros }, perfil = {}) {
  const Q = suaviza(quadros, 2);
  const canela = mediana(Q.map((q) => Math.max(dist(q.lm[L.joeE], q.lm[L.torE]), dist(q.lm[L.joeD], q.lm[L.torD]))));
  // perna da frente: joelho mais alto (o de trás está no chão) e ajoelhado (quadril baixo)
  const chave = (q) => {
    const p = q.lm;
    const dif = p[L.joeD].y - p[L.joeE].y; // >0: joelho esquerdo mais alto
    if (Math.abs(dif) < canela * 0.35) return null;
    const s = dif > 0 ? 'E' : 'D', o = s === 'E' ? 'D' : 'E';
    // joelho de trás perto do chão (na altura do tornozelo da frente)
    if (Math.abs(p[L['joe' + o]].y - p[L['tor' + s]].y) > canela * 0.45) return null;
    return s;
  };
  const eps = episodios(Q, chave, { minDur: 0.8 });
  if (!eps.length) return { erro: 'Não encontrei a posição ajoelhada. Grave de lado, com um joelho no chão e o outro pé à frente, corpo inteiro aparecendo.' };
  const frenteDe = (p, s) => Math.sign(p[L['pon' + s]].x - p[L['cal' + s]].x) || 1;
  const momentos = [];
  for (const e of eps) {
    const s = e.chave, o = s === 'E' ? 'D' : 'E';
    const cal0 = mediana(Q.slice(e.ini, e.fim + 1).map((q) => q.lm[L['cal' + s]].y));
    let melhor = null;
    for (let i = e.ini; i <= e.fim; i++) {
      const p = Q[i].lm, fr = frenteDe(p, s);
      const calSubiu = (cal0 - p[L['cal' + s]].y) / canela;
      const a = angVert(p[L['tor' + s]], p[L['joe' + s]], fr);
      if (calSubiu > 0.08) continue;
      if (!melhor || a > melhor.a) melhor = { a, i, fr };
    }
    if (!melhor) continue;
    const p = Q[melhor.i].lm;
    const tronco = angVert(p[L['qua' + o]], med(p[L.ombroE], p[L.ombroD]), melhor.fr);
    const coxaTras = angVert(p[L['joe' + o]], p[L['qua' + o]], melhor.fr); // >0: quadril à frente do joelho (extensão)
    const nota = melhor.a >= 40 ? 3 : melhor.a >= 35 ? 2 : 1;
    momentos.push({
      n: momentos.length + 1, t: Q[melhor.i].t, lado: s, nota, ang: melhor.a, tronco, coxaTras, passou: nota === 3,
      titulo: `Tornozelo ${NOMES_LADO[s]}: ${Math.round(melhor.a)}°`,
      itens: [
        ['Canela da frente', nota === 3, `${Math.round(melhor.a)}° (${nota === 3 ? 'bom, 40° ou mais' : nota === 2 ? 'moderado, 35 a 40°' : 'limitado, menos de 35°'})`],
        ['Calcanhar', true, 'ficou no chão'],
        ['Tronco', Math.abs(tronco) <= 12, Math.abs(tronco) <= 12 ? 'em pé' : 'inclinou (compensação)'],
        ['Quadril de trás', coxaTras >= 0, coxaTras >= 0 ? 'estendeu' : 'não estendeu'],
      ],
    });
  }
  if (!momentos.length) return { erro: 'O calcanhar da frente saiu do chão o tempo todo. Mantenha o calcanhar apoiado e grave de novo.' };
  const lados = {};
  for (const m of momentos) if (!lados[m.lado] || m.ang > lados[m.lado].ang) lados[m.lado] = m;
  const nota = Math.min(...Object.values(lados).map((m) => m.nota));
  const achados = [];
  for (const m of Object.values(lados)) {
    achados.push(m.nota === 3
      ? { tipo: 'ok', titulo: `Tornozelo ${NOMES_LADO[m.lado]}: boa mobilidade`, texto: `A canela inclinou ${Math.round(m.ang)}° com o calcanhar no chão.` }
      : { tipo: m.nota === 2 ? 'alerta' : 'ruim', titulo: `Tornozelo ${NOMES_LADO[m.lado]}: mobilidade ${m.nota === 2 ? 'moderada' : 'limitada'}`, texto: `A canela inclinou ${Math.round(m.ang)}°. O ideal é 40° ou mais.`,
        musculos: { encurtados: 'sóleo e gastrocnêmio (panturrilha)', fracos: 'tibial anterior', riscos: 'joelho para dentro no agachamento, canelite, tendinite de Aquiles, entorse' } });
    if (Math.abs(m.tronco) > 12) achados.push({ tipo: 'alerta', titulo: `Tronco inclinou (lado ${NOMES_LADO[m.lado]})`, texto: 'Ao levar o joelho à frente, o tronco inclinou. Pode indicar flexor do quadril encurtado na perna de trás.',
      musculos: { encurtados: 'flexores do quadril (iliopsoas, reto femoral) da perna de trás', fracos: 'glúteo máximo, abdominais', riscos: 'dor lombar, compensação na lombar ao estender o quadril' } });
  }
  if (lados.E && lados.D && Math.abs(lados.E.ang - lados.D.ang) > 5) achados.push({ tipo: 'alerta', titulo: 'Assimetria entre os tornozelos', texto: `Diferença de ${Math.round(Math.abs(lados.E.ang - lados.D.ang))}° entre os lados (acima de 5°).` });
  if (!lados.E || !lados.D) achados.push({ tipo: 'alerta', titulo: 'Só um lado foi analisado', texto: 'Para o resultado completo, faça dos dois lados no mesmo vídeo.' });
  const medidas = ['E', 'D'].filter((s) => lados[s]).map((s) => ({ rotulo: `tornozelo ${NOMES_LADO[s]}`, valor: `${Math.round(lados[s].ang)}°`, cor: corNota(lados[s].nota) }));
  return {
    nota, momentos, medidas, achados, quadros: Q,
    trecho: [Q[eps[0].ini].t - 1, Q[eps[eps.length - 1].fim].t + 0.6],
    legenda: [[VERDE, '40° ou mais'], [AMARELO, '35 a 40°'], [VERMELHO, 'menos de 35°']],
    desenha(ctx, P, esc, t, m) {
      const pts = { lm: [...Array(33)].map((_, i) => P(i)) };
      const s = chave(pts) || m?.lado; if (!s) return;
      const o = s === 'E' ? 'D' : 'E', p = pts.lm, fr = frenteDe(p, s);
      const tor = p[L['tor' + s]], joe = p[L['joe' + s]];
      const a = angVert(tor, joe, fr), n = a >= 40 ? 3 : a >= 35 ? 2 : 1;
      // prumo no tornozelo e linha de 40° de referência
      const c = dist(tor, joe);
      linha(ctx, tor, { x: tor.x, y: tor.y - c * 1.3 }, 'rgba(255,255,255,.45)', 2 * esc, [10 * esc, 10 * esc]);
      const r40 = (40 * Math.PI) / 180;
      linha(ctx, tor, { x: tor.x + Math.sin(r40) * c * 1.3 * fr, y: tor.y - Math.cos(r40) * c * 1.3 }, 'rgba(92,200,255,.7)', 3 * esc, [12 * esc, 9 * esc]);
      etiqueta(ctx, tor.x + Math.sin(r40) * c * 1.35 * fr, tor.y - Math.cos(r40) * c * 1.35, 'meta 40°', AZUL, esc * 0.8, fr < 0);
      // canela, coxa da frente, perna de trás e tronco
      linha(ctx, tor, joe, corNota(n), 7 * esc, null, true);
      linha(ctx, joe, p[L['qua' + s]], BRANCO, 5 * esc);
      linha(ctx, p[L['qua' + o]], p[L['joe' + o]], 'rgba(255,255,255,.7)', 5 * esc);
      linha(ctx, p[L['joe' + o]], p[L['tor' + o]], 'rgba(255,255,255,.7)', 5 * esc);
      const om = med(p[L.ombroE], p[L.ombroD]), tr = angVert(p[L['qua' + o]], om, fr);
      linha(ctx, p[L['qua' + o]], om, Math.abs(tr) <= 12 ? VERDE : VERMELHO, 5 * esc);
      for (const k of [tor, joe, p[L['qua' + s]], p[L['joe' + o]], om]) ponto(ctx, k, esc);
      etiqueta(ctx, joe.x + fr * 26 * esc, joe.y - 26 * esc, `Canela ${Math.round(a)}°`, corNota(n), esc, fr < 0);
    },
  };
}

// ---------------------------------------------------------------- SENTAR E ALCANÇAR (lateral)
// Tabela (CSEP/ACSM, banco com os pés na marca de 26 cm): [excelente, muito bom, bom, regular] por faixa etária
const WELLS = {
  M: [[19, 40, 34, 30, 25], [29, 40, 34, 30, 25], [39, 38, 33, 28, 23], [49, 35, 29, 24, 18], [59, 35, 28, 24, 16], [200, 33, 25, 20, 15]],
  F: [[19, 43, 38, 34, 29], [29, 41, 37, 33, 28], [39, 41, 36, 32, 27], [49, 38, 34, 30, 25], [59, 39, 33, 30, 25], [200, 35, 31, 27, 23]],
};
export function classificaWells(banco, perfil) {
  const tab = WELLS[perfil.sexo === 'F' ? 'F' : 'M'];
  const linhaT = tab.find((r) => (perfil.idade || 25) <= r[0]);
  const [, ex, mb, b, r] = linhaT;
  if (banco >= ex) return ['Excelente', 3];
  if (banco >= mb) return ['Muito bom', 3];
  if (banco >= b) return ['Bom', 2];
  if (banco >= r) return ['Regular', 2];
  return ['Precisa melhorar', 1];
}
export function avaliaWells({ quadros }, perfil = {}) {
  const Q = suaviza(quadros, 2);
  const sentado = (q) => {
    const p = q.lm, qu = med(p[L.quaE], p[L.quaD]), to = med(p[L.torE], p[L.torD]);
    const perna = dist(qu, to);
    return Math.abs(qu.y - to.y) < perna * 0.35 && Math.abs(qu.x - to.x) > perna * 0.8 ? 'S' : null;
  };
  const eps = episodios(Q, sentado, { minDur: 1 });
  if (!eps.length) return { erro: 'Não encontrei a posição sentada com as pernas esticadas. Grave de lado, com o corpo inteiro aparecendo.' };
  const e = eps.reduce((a, b) => (b.fim - b.ini > a.fim - a.ini ? b : a));
  const sub = Q.slice(e.ini, e.fim + 1);
  // lado mais visível para a câmera
  const vis = (s) => mediana(sub.map((q) => q.lm[L['qua' + s]].v + q.lm[L['joe' + s]].v + q.lm[L['tor' + s]].v));
  const s = vis('E') >= vis('D') ? 'E' : 'D';
  const pernaPx = mediana(sub.map((q) => dist(q.lm[L['qua' + s]], q.lm[L['tor' + s]])));
  const altura = perfil.altura || 170;
  const cmPx = (altura * 0.491) / pernaPx;
  const fr = Math.sign(mediana(sub.map((q) => q.lm[L['tor' + s]].x - q.lm[L['qua' + s]].x))) || 1;
  const alcance = (p) => {
    const dedo = Math.max(p[L.dedoE].x * fr, p[L.dedoD].x * fr);
    return (dedo - p[L['pon' + s]].x * fr) * cmPx;
  };
  let melhor = null;
  for (let i = e.ini; i <= e.fim; i++) { const a = alcance(Q[i].lm); if (!melhor || a > melhor.a) melhor = { a, i }; }
  const p = Q[melhor.i].lm;
  const joe = angEntre(p[L['joe' + s]], p[L['qua' + s]], p[L['joe' + s]], p[L['tor' + s]]);
  const banco = melhor.a + 26;
  const [classe, nota] = classificaWells(banco, perfil);
  const txtAlc = melhor.a >= 0 ? `passou ${Math.round(melhor.a)} cm dos pés` : `faltaram ${Math.round(-melhor.a)} cm para os pés`;
  const momentos = [{ n: 1, t: Q[melhor.i].t, lado: s, nota, passou: nota === 3,
    titulo: `Alcance: ${classe}`,
    itens: [
      ['Alcance', melhor.a >= 0, txtAlc],
      ['Banco de Wells', nota >= 2, `${Math.round(banco)} cm (${classe.toLowerCase()})`],
      ['Joelhos esticados', joe > 165, joe > 165 ? 'sim' : 'dobraram (o resultado fica maior que o real)'],
    ] }];
  const achados = [nota === 3
    ? { tipo: 'ok', titulo: `Flexibilidade ${classe.toLowerCase()}`, texto: `Você ${txtAlc}. No banco de Wells, isso dá ${Math.round(banco)} cm.` }
    : { tipo: nota === 2 ? 'alerta' : 'ruim', titulo: `Flexibilidade: ${classe.toLowerCase()}`, texto: `Você ${txtAlc}. No banco de Wells, isso dá ${Math.round(banco)} cm.`,
      musculos: { encurtados: 'posteriores de coxa, panturrilha, eretores da coluna lombar', fracos: 'abdominais (controle da pelve)', riscos: 'dor lombar, distensão de posterior de coxa' } }];
  if (joe <= 165) achados.push({ tipo: 'alerta', titulo: 'Os joelhos dobraram', texto: 'Mantenha os joelhos esticados para o resultado valer.' });
  if (!perfil.altura) achados.push({ tipo: 'alerta', titulo: 'Altura não informada', texto: 'Usei 170 cm para converter a medida. Informe sua altura para mais precisão.' });
  return {
    nota, momentos, achados, quadros: Q,
    medidas: [{ rotulo: 'alcance', valor: `${melhor.a >= 0 ? '+' : ''}${Math.round(melhor.a)} cm`, cor: corNota(nota) }, { rotulo: 'banco de Wells', valor: `${Math.round(banco)} cm`, cor: corNota(nota) }, { rotulo: 'classificação', valor: classe, cor: corNota(nota) }],
    trecho: [Q[e.ini].t - 0.5, Q[e.fim].t + 0.5],
    legenda: [[AZUL, 'linha dos pés'], [VERDE, 'passou dos pés'], [VERMELHO, 'não chegou']],
    desenha(ctx, P, esc) {
      const pon = P(L['pon' + s]), qua = P(L['qua' + s]), joeP = P(L['joe' + s]), tor = P(L['tor' + s]);
      const dE = P(L.dedoE), dD = P(L.dedoD), dedo = dE.x * fr > dD.x * fr ? dE : dD;
      const a = (dedo.x - pon.x) * fr * cmPx / P.k;
      linha(ctx, { x: pon.x, y: pon.y + 30 * esc }, { x: pon.x, y: pon.y - dist(qua, tor) * 0.9 }, AZUL, 4 * esc, [10 * esc, 8 * esc]);
      linha(ctx, qua, joeP, BRANCO, 5 * esc); linha(ctx, joeP, tor, BRANCO, 5 * esc);
      linha(ctx, qua, med(P(L.ombroE), P(L.ombroD)), BRANCO, 5 * esc);
      linha(ctx, { x: dedo.x, y: pon.y - 50 * esc }, { x: pon.x, y: pon.y - 50 * esc }, a >= 0 ? VERDE : VERMELHO, 6 * esc, null, true);
      ponto(ctx, dedo, esc * 1.4, a >= 0 ? VERDE : VERMELHO);
      for (const k of [qua, joeP, tor, pon]) ponto(ctx, k, esc);
      etiqueta(ctx, (dedo.x + pon.x) / 2, pon.y - 86 * esc, `${a >= 0 ? '+' : ''}${Math.round(a)} cm`, a >= 0 ? VERDE : VERMELHO, esc);
    },
  };
}

// ---------------------------------------------------------------- desenho
function linha(ctx, a, b, cor, larg, tracejado, brilho) {
  ctx.save();
  ctx.strokeStyle = cor; ctx.lineWidth = larg; ctx.lineCap = 'round';
  if (tracejado) ctx.setLineDash(tracejado);
  if (brilho) { ctx.shadowColor = cor; ctx.shadowBlur = 12; }
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.restore();
}
function ponto(ctx, p, esc, cor = '#fff') {
  ctx.beginPath(); ctx.arc(p.x, p.y, 7 * esc, 0, 7);
  ctx.fillStyle = '#0b0f15'; ctx.fill(); ctx.lineWidth = 3 * esc; ctx.strokeStyle = cor; ctx.stroke();
}
export function etiqueta(ctx, x, y, texto, cor, esc, alinhaDireita) {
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
