// Correção por vídeo: agachamento de treino (livre, barra na frente, taça, sumô)
// Critérios (referências do Donaldo: Delavier, Floyd + literatura recente):
//  - profundidade = flexão de quadril (ângulo tronco-coxa): ≥110° bom, 100–110° aceitável, <100° raso
//  - tronco comparado com a canela, com tolerância pela variante e pela proporção coxa/canela de cada pessoa
//  - calcanhar no chão
//  - controle: descida não muito rápida e profundidade mantida até a última repetição
//  - joelho passar da ponta do pé NÃO é erro (só informação)

const LADO = {
  esq: { orelha: 7, ombro: 11, cotovelo: 13, punho: 15, quadril: 23, joelho: 25, tornozelo: 27, calcanhar: 29, ponta: 31 },
  dir: { orelha: 8, ombro: 12, cotovelo: 14, punho: 16, quadril: 24, joelho: 26, tornozelo: 28, calcanhar: 30, ponta: 32 },
};
const grau = (r) => (r * 180) / Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mediana = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// ângulo do segmento a->b em relação à vertical (para cima); + = inclinado para frente
const angVertical = (a, b, frente) => grau(Math.atan2((b.x - a.x) * frente, a.y - b.y));
// ângulo no vértice v entre os segmentos v->a e v->b
function angEntre(a, v, b) {
  const x1 = a.x - v.x, y1 = a.y - v.y, x2 = b.x - v.x, y2 = b.y - v.y;
  return grau(Math.acos(clamp((x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) * Math.hypot(x2, y2) || 1), -1, 1)));
}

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

// ---------- quais exercícios têm análise ----------
const NAO = /b[uú]lgar|unilateral|afundo|passada|pistol|hack|leg\b|leg press|sissy|avan[cç]o|lunge|split|isom|salto|jump|pulo|cadeira|m[aá]quina|step/i;
export function varianteAgachamento(nome) {
  const n = String(nome || '');
  if (!/agach|squat/i.test(n) || NAO.test(n)) return null;
  if (/frontal|na frente|front/i.test(n)) return 'frente';
  if (/ta[cç]a|goblet/i.test(n)) return 'taca';
  if (/sum[oô]/i.test(n)) return 'sumo';
  return 'costas';
}
export const NOME_VARIANTE = { costas: 'barra nas costas', frente: 'barra na frente', taca: 'taça', sumo: 'sumô' };

// limites (fáceis de ajustar depois de ver os vídeos reais)
export const LIMITES = {
  quadrilBom: 110, quadrilMin: 100,
  troncoTol: { costas: 20, sumo: 20, frente: 15, taca: 15 }, // graus a mais que a canela
  troncoAmarelo: 10,          // faixa amarela acima da tolerância
  calcanhar: 0.08,            // fração da canela
  descidaRapida: 0.8,         // segundos
  perdaProfundidade: 10,      // graus entre a 1ª e a última repetição
};

export function avaliaAgachamentoTreino({ quadros }, variante = 'costas') {
  if (quadros.length < 8) return { erro: 'Não consegui enxergar o corpo no vídeo. Filme de lado, com o corpo inteiro (dos pés à cabeça) aparecendo e boa luz.' };
  const Q0 = suaviza(quadros);
  const vis = (lado) => Q0.reduce((s, q) => s + Object.values(LADO[lado]).reduce((z, k) => z + q.lm[k].v, 0), 0);
  const lado = vis('esq') >= vis('dir') ? 'esq' : 'dir';
  const I = LADO[lado];
  const pt = (q, n) => q.lm[I[n]];
  const frente = Math.sign(mediana(Q0.map((q) => pt(q, 'ponta').x - pt(q, 'calcanhar').x))) || 1;
  const canelaLen = pct(Q0.map((q) => dist(pt(q, 'tornozelo'), pt(q, 'joelho'))), 0.9);
  const coxaLen = pct(Q0.map((q) => dist(pt(q, 'quadril'), pt(q, 'joelho'))), 0.9);
  const troncoLen = pct(Q0.map((q) => dist(pt(q, 'quadril'), pt(q, 'ombro'))), 0.9);

  // filmou de frente? (ombros muito afastados na imagem em relação ao tronco)
  const O = (q, k) => q.lm[k];
  const largOmbros = mediana(Q0.map((q) => Math.abs(O(q, 11).x - O(q, 12).x))) / troncoLen;
  const deFrente = largOmbros > 0.55;

  // trecho válido: corpo visível + pés parados (ignora tirar a barra do suporte e se posicionar)
  const visivel = Q0.map((q) => ['tornozelo', 'joelho', 'quadril', 'ombro'].every((n) => pt(q, n).v > 0.5));
  const pesParados = Q0.map((q) => {
    const viz = Q0.filter((z) => Math.abs(z.t - q.t) <= 0.5);
    const xs = viz.map((z) => pt(z, 'tornozelo').x), ys = viz.map((z) => pt(z, 'tornozelo').y);
    return (Math.max(...xs) - Math.min(...xs)) / canelaLen < 0.25 && (Math.max(...ys) - Math.min(...ys)) / canelaLen < 0.25;
  });
  const valido = Q0.map((_, i) => visivel[i] && pesParados[i]);
  let mIni = -1, mFim = -1, iniT = -1, ultOk = -1;
  for (let i = 0; i < Q0.length; i++) {
    if (!valido[i]) continue;
    if (iniT < 0 || (ultOk < i - 1 && Q0[i].t - Q0[ultOk].t > 0.8) || Q0[i].t - Q0[ultOk].t > 2.5) iniT = i; // quadros que faltam (leitura atrasou) não quebram o trecho; só quadros inválidos
    ultOk = i;
    if (mIni < 0 || Q0[i].t - Q0[iniT].t > Q0[mFim].t - Q0[mIni].t) { mIni = iniT; mFim = i; }
  }
  if (mIni < 0 || Q0[mFim].t - Q0[mIni].t < 1.5) return { erro: 'Não consegui acompanhar a série. Apoie o celular parado, de lado para você, com o corpo inteiro aparecendo (pés e cabeça), e grave a série toda.' };
  const Q = Q0.slice(mIni, mFim + 1);
  const calcBase = pct(Q.map((q) => pt(q, 'calcanhar').y), 0.6); // calcanhar apoiado (y maior = mais baixo)

  // sinais por quadro
  const flexQ = Q.map((q) => 180 - angEntre(pt(q, 'ombro'), pt(q, 'quadril'), pt(q, 'joelho')));
  const flexJ = Q.map((q) => 180 - angEntre(pt(q, 'quadril'), pt(q, 'joelho'), pt(q, 'tornozelo')));
  const yq = Q.map((q) => pt(q, 'quadril').y);
  const yEmPe = pct(yq, 0.08);
  const fundura = yq.map((y) => (y - yEmPe) / canelaLen);
  const maxF = Math.max(...fundura);
  if (maxF < 0.2) return { erro: 'Não vi o agachamento acontecer. Confira se o vídeo mostra a série inteira, de lado.' };

  // repetições com histerese (conta também as rasas)
  const alto = Math.max(0.25, maxF * 0.4), baixo = alto * 0.5;
  const reps = [];
  let dentro = false, ini = 0;
  for (let i = 0; i < Q.length; i++) {
    if (!dentro && fundura[i] > alto) { dentro = true; ini = i; }
    else if (dentro && fundura[i] < baixo) { dentro = false; reps.push([ini, i]); }
  }
  if (dentro) reps.push([ini, Q.length - 1]);
  if (!reps.length) return { erro: 'Não consegui contar as repetições. Grave de novo, de lado, com o corpo inteiro aparecendo.' };

  // proporções da pessoa → tolerância do tronco (fêmur longo inclina mais, Delavier)
  const razaoCoxa = coxaLen / canelaLen;
  const ajusteFemur = clamp(Math.round((razaoCoxa - 1.05) * 40), -4, 8);
  const tolTronco = LIMITES.troncoTol[variante] + ajusteFemur;

  const repeticoes = reps.map(([a, b], n) => {
    // fundo = maior flexão de quadril dentro da repetição
    let iF = a; for (let k = a; k <= b; k++) if (flexQ[k] > flexQ[iF]) iF = k;
    const F = Q[iF], p = (nm) => pt(F, nm);
    const quadril = flexQ[iF], joelho = flexJ[iF];
    const angCanela = angVertical(p('tornozelo'), p('joelho'), frente);
    const angTronco = angVertical(p('quadril'), p('ombro'), frente);
    const difTronco = angTronco - angCanela;
    // calcanhar: maior subida perto do fundo
    let calcSubiu = 0;
    for (let k = a; k <= b; k++) calcSubiu = Math.max(calcSubiu, (calcBase - pt(Q[k], 'calcanhar').y) / canelaLen);
    // tempo de descida: do começo da descida (fundura > 0.1) até o fundo
    let iD = iF; while (iD > 0 && fundura[iD - 1] > 0.1 && Q[iF].t - Q[iD - 1].t < 6) iD--;
    let iS = iF; while (iS < Q.length - 1 && fundura[iS + 1] > 0.1 && Q[iS + 1].t - Q[iF].t < 6) iS++;
    const descida = Q[iF].t - Q[iD].t, subida = Q[iS].t - Q[iF].t;

    const prof = quadril >= LIMITES.quadrilBom ? 'verde' : quadril >= LIMITES.quadrilMin ? 'amarelo' : 'vermelho';
    const tronco = difTronco <= tolTronco ? 'verde' : difTronco <= tolTronco + LIMITES.troncoAmarelo ? 'amarelo' : 'vermelho';
    const calcanhar = calcSubiu < LIMITES.calcanhar ? 'verde' : 'vermelho';
    const controle = descida >= LIMITES.descidaRapida ? 'verde' : 'amarelo';
    const boa = prof !== 'vermelho' && tronco !== 'vermelho' && calcanhar === 'verde';
    return {
      n: n + 1, tFundo: F.t, iFundo: iF, tIni: Q[a].t, tFim: Q[b].t, boa,
      crit: { prof, tronco, calcanhar, controle },
      medidas: { quadril, joelho, angCanela, angTronco, difTronco, calcSubiu, descida, subida },
    };
  });

  // queda de qualidade no fim da série
  const fq = repeticoes.map((r) => r.medidas.quadril);
  const perdeu = fq.length >= 3 && (Math.max(...fq.slice(0, 2)) - Math.min(...fq.slice(-2))) >= LIMITES.perdaProfundidade;
  const boas = repeticoes.filter((r) => r.boa).length;
  const total = repeticoes.length;
  const razao = boas / total;
  const nota = razao >= 0.8 ? 'otima' : razao >= 0.5 ? 'ajustes' : 'melhorar';

  // dicas em linguagem simples, só do que aconteceu
  const conta = (c, v) => repeticoes.filter((r) => r.crit[c] === v).length;
  const dicas = [];
  const rasas = conta('prof', 'vermelho'), quase = conta('prof', 'amarelo');
  if (rasas) dicas.push({ tipo: 'ruim', titulo: `Faltou profundidade em ${rasas} de ${total}`, texto: `Desça até o quadril dobrar uns 110° (coxa perto da horizontal ou um pouco abaixo). Sua média foi ${Math.round(media(fq))}°. Se o tronco cair ou o calcanhar subir antes disso, reduza a carga e fale com seu personal.` });
  else if (quase) dicas.push({ tipo: 'atencao', titulo: `Profundidade aceitável em ${quase} de ${total}`, texto: `Faltou pouco: tente descer mais um pouco (alvo de 110° no quadril). Média: ${Math.round(media(fq))}°.` });
  else dicas.push({ tipo: 'ok', titulo: 'Boa profundidade', texto: `Todas as repetições chegaram em 110° de quadril ou mais (média ${Math.round(media(fq))}°).` });
  const tr = conta('tronco', 'vermelho'), ta = conta('tronco', 'amarelo');
  if (tr || ta) dicas.push({ tipo: tr ? 'ruim' : 'atencao', titulo: `Tronco inclinou demais em ${tr + ta} de ${total}`, texto: variante === 'frente' || variante === 'taca'
    ? 'Com a carga na frente o tronco deve ficar mais em pé. Peito aberto, cotovelos altos, e inspire e trave o abdômen antes de descer.'
    : 'Peito aberto, olhar à frente, e inspire e trave o abdômen antes de descer. Pés um pouco mais afastados ou um calço no calcanhar ajudam a ficar mais em pé.' });
  else dicas.push({ tipo: 'ok', titulo: 'Tronco bem posicionado', texto: 'A inclinação do tronco ficou dentro do esperado para o seu corpo e para esse tipo de agachamento.' });
  const cs = conta('calcanhar', 'vermelho');
  if (cs) dicas.push({ tipo: 'ruim', titulo: `Calcanhar saiu do chão em ${cs} de ${total}`, texto: 'Mantenha o peso no meio do pé até o calcanhar. Costuma ser falta de mobilidade de tornozelo: um calço de 1 a 2 cm no calcanhar ajuda.' });
  const rapidas = conta('controle', 'amarelo');
  if (rapidas) dicas.push({ tipo: 'atencao', titulo: `Descida rápida em ${rapidas} de ${total}`, texto: 'Desça com controle, em pelo menos 1 a 2 segundos. Isso protege a lombar e o joelho e aumenta o estímulo.' });
  if (perdeu) dicas.push({ tipo: 'atencao', titulo: 'Perdeu profundidade no fim da série', texto: 'As últimas repetições ficaram mais rasas que as primeiras. Sinal de cansaço: talvez a carga esteja um pouco alta para essa quantidade de repetições.' });
  dicas.push({ tipo: 'info', titulo: 'Coluna: confira no replay', texto: 'A câmera não enxerga as vértebras. Veja no replay se a lombar arredonda no fundo; as costas devem ficar alinhadas o tempo todo.' });

  return {
    variante, total, boas, nota, perdeu, dicas, repeticoes, lado, frente, indices: I, deFrente,
    trecho: [Q[0].t, Q[Q.length - 1].t], quadros: Q, canelaLen, yEmPe, maxF,
    proporcoes: { razaoCoxa: +razaoCoxa.toFixed(2), tolTronco },
    medias: { quadril: Math.round(media(fq)) },
  };
}
const media = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);

export const NOTA_TXT = { otima: 'Ótima série', ajustes: 'Boa, com ajustes', melhorar: 'Precisa melhorar' };

// resumo que vai para o banco (sem os quadros)
export function resumoParaSalvar(r) {
  return {
    variante: r.variante, total: r.total, boas: r.boas, nota: r.nota, perdeu: r.perdeu, proporcoes: r.proporcoes, medias: r.medias,
    dicas: r.dicas.filter((d) => d.tipo !== 'info').map((d) => ({ tipo: d.tipo, titulo: d.titulo })),
    reps: r.repeticoes.map((x) => ({ n: x.n, boa: x.boa, crit: x.crit, quadril: Math.round(x.medidas.quadril), tronco: Math.round(x.medidas.angTronco), canela: Math.round(x.medidas.angCanela), descida: +x.medidas.descida.toFixed(1) })),
  };
}
