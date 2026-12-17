// Correção por vídeo (todos filmados de lado): terra, supino, puxador, tríceps pulley, rosca direta e,
// em teste desde 2026-12-17 (gabarito TorqueLabs + padrão do Donaldo): leg press 45°, stiff, remada curvada,
// elevação pélvica, búlgaro, tríceps testa, tríceps francês, rosca Scott, cadeira extensora e mesa flexora.
// Referências: Delavier (Guia dos Movimentos de Musculação), Floyd e estudos recentes.
// Os limites ficam em LIM para calibrar com os vídeos reais do Donaldo.
import { varianteAgachamento } from './agacha.js?v=202612122130';

const LADO = {
  esq: { nariz: 0, orelha: 7, ombro: 11, cotovelo: 13, punho: 15, quadril: 23, joelho: 25, tornozelo: 27, calcanhar: 29, ponta: 31 },
  dir: { nariz: 0, orelha: 8, ombro: 12, cotovelo: 14, punho: 16, quadril: 24, joelho: 26, tornozelo: 28, calcanhar: 30, ponta: 32 },
};
const grau = (r) => (r * 180) / Math.PI;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mediana = (arr) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.floor(s.length * p)))]; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const media = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const faixa = (a) => Math.max(...a) - Math.min(...a);
const faixaRob = (a) => (a.length < 4 ? faixa(a) : pct(a, 0.92) - pct(a, 0.08)); // sem os picos de leitura
// repetição de verdade: descarta pegar/soltar o peso (mãos acima do ombro, tronco muito inclinado)
function filtraReps(Q, eps, ok) { return eps.filter((e) => Q.slice(e.a, e.b + 1).every(ok)); }
export const angVertical = (a, b, frente) => grau(Math.atan2((b.x - a.x) * frente, a.y - b.y));
export function angEntre(a, v, b) {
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
// cor de um valor: maior é melhor (ou menor, com inverte)
const cor = (v, verde, amarelo, menorMelhor) => (menorMelhor ? (v <= verde ? 'verde' : v <= amarelo ? 'amarelo' : 'vermelho') : (v >= verde ? 'verde' : v >= amarelo ? 'amarelo' : 'vermelho'));

// ---------------- limites (calibrar com os vídeos) ----------------
export const LIM = {
  terra: { saidaQuadril: [0.28, 0.2], saidaTronco: 60, barraLonge: [0.35, 0.5], quadrilPrimeiro: [8, 15], lockoutQuadril: [15, 25], lockoutJoelho: 20, hiperext: -12, descida: 0.5 },
  supino: { linhaBarra: [0.06, 0], trava: 175, cotoveloDesce: [-0.05, -0.25], extensao: [155, 140], gluteo: 0.2, descida: 0.6 },
  puxador: { barraDesce: [-0.35, -0.6], extensao: [150, 135], balanco: [9, 14], pendulo: true, volta: 0.6, inclina: [13, 18] }, // inclina: tronco para trás, 5-10° no máximo (algumas máquinas pedem pela polia)
  triceps: { extensao: [160, 145], volta: [100, 120], cotovelo: [0.2, 0.35], tronco: [6, 10], volta_t: 0.6 }, // tronco: pêndulo na ida e volta (inclinar à frente parado pode)
  rosca: { sobe: [60, 80], estende: [150, 135], tronco: [5, 9], tras: [5, 10], cotovelo: [0.2, 0.35], descida: 0.6 }, // tras: tronco indo para trás na subida (hiperlordose)
  // ---- em teste (ângulos de flexão: 0° = estendido) ----
  legpress: { joelho: [85, 70], quadril: [130, 140], trava: 5, descida: 0.6 },                 // joelho ~95°, quadril até ~130° (mais = pelve descola do encosto)
  stiff: { quadril: [60, 45], joelho: [35, 50], barra: [0.35, 0.55], lockout: [15, 25], descida: 0.8 }, // quadril até ~72°, joelho levemente dobrado e parado
  remada: { tronco: [45, 30], puxa: [95, 115], extensao: [150, 135], balanco: [8, 14], volta: 0.6 },   // tronco ~65° da vertical, cotovelo bem dobrado no fim
  pelvica: { topo: [170, 160], hiper: 0.12, joelho: [70, 115], desce: [140, 155], descida: 0.6 },  // quadril alinhado ao tronco em cima, canela ~vertical
  bulgaro: { joelho: [80, 65], tronco: [25, 40], sobe: [20, 30], descida: 0.6 },
  testa: { braco: [12, 20], desce: [70, 90], extensao: [155, 140], descida: 0.6 },              // flexão até ~110-130°, braço parado
  frances: { braco: [12, 20], desce: [65, 85], extensao: [155, 140], tras: [5, 10], descida: 0.6 },
  scott: { sobe: [55, 75], estende: [150, 135], descida: 0.6 },                                    // flexão até ~135°
  extensora: { estende: [165, 150], quadril: 0.15, volta: [100, 120], descida: 0.8 },
  flexora: { flexiona: [100, 85], quadril: [0.12, 0.22], volta: [25, 40], descida: 0.8 },        // flexão até ~115°
};
// exercícios já calibrados e liberados para os alunos (os outros ficam prontos, mas escondidos)
export const ATIVOS = ['agachamento'];

// ---------------- qual análise vale para cada exercício (pelo nome) ----------------
export function tipoCorrecao(nome) {
  const n = String(nome || '');
  const va = varianteAgachamento(n);
  if (va) return { tipo: 'agachamento', variante: va };
  if (/terra|deadlift/i.test(n) && !/sum[oô]|romeno|stiff|rdl|unilateral|trap|hex/i.test(n)) return { tipo: 'terra' };
  if (/supino|bench/i.test(n) && !/declinad|m[aá]quina|articulad|unilateral|fechado/i.test(n)) return { tipo: 'supino' };
  if (/tr[ií]ceps/i.test(n) && /pulley|polia|corda|cabo|puxador/i.test(n) && !/testa|franc[eê]s|coice|banco|mergulho|unilateral|acima|nuca/i.test(n)) return { tipo: 'triceps' };
  if (/puxad|puxador|pulldown|pulley/i.test(n) && !/tr[aá]s|nuca|unilateral|tr[ií]ceps|baixa|remada|bra[cç]os? estendidos/i.test(n)) return { tipo: 'puxador' };
  if (/rosca/i.test(n) && !/scott|concentrad|martelo|inversa|banco|alternad|unilateral|punho|spider|21/i.test(n)) return { tipo: 'rosca' };
  if (/leg\s*press/i.test(n) && !/180|horizontal|panturrilha|unilateral/i.test(n)) return { tipo: 'legpress' };
  if (/stiff|rdl|romeno/i.test(n) && !/unilateral/i.test(n)) return { tipo: 'stiff' };
  if (/remada/i.test(n) && /curvad/i.test(n) && !/unilateral|serrote|cavalinho|apoiad/i.test(n)) return { tipo: 'remada' };
  if (/eleva[cç][aã]o\s*(p[eé]lvica|de\s*quadril|quadril)|hip\s*thrust/i.test(n) && !/unilateral/i.test(n)) return { tipo: 'pelvica' };
  if (/b[uú]lgar/i.test(n)) return { tipo: 'bulgaro' };
  if (/tr[ií]ceps/i.test(n) && /testa|skull/i.test(n)) return { tipo: 'testa' };
  if (/tr[ií]ceps/i.test(n) && /franc[eê]s/i.test(n)) return { tipo: 'frances' };
  if (/rosca/i.test(n) && /scott/i.test(n)) return { tipo: 'scott' };
  if (/extensora/i.test(n)) return { tipo: 'extensora' };
  if (/mesa\s*flexora|flexora\s*deitad/i.test(n)) return { tipo: 'flexora' };
  return null;
}
export const analiseLiberada = (nome) => { const t = tipoCorrecao(nome); return !!t && ATIVOS.includes(t.tipo); };

// ---------------- textos dos critérios ----------------
export const CRIT = {
  saida: { nome: 'Saída', verde: 'quadril na altura certa', amarelo: 'quadril baixo', vermelho: 'virou agachamento',
    dica: 'Na saída, o quadril fica acima do joelho e o ombro um pouco à frente da barra. Se o quadril desce demais, o terra vira agachamento de terra: perde a função de puxada e vira empurrada.' },
  costas: { nome: 'Costas', verde: 'firmes', amarelo: 'tronco muito deitado',
    dica: 'Tronco muito deitado na saída costuma vir com as costas arredondadas (em "C"). Coluna alinhada, escápulas fechadas e olhar para frente, sem jogar o queixo para frente.' },
  linhaBarra: { nome: 'Onde a barra desce', verde: 'linha do mamilo', amarelo: 'alta', vermelho: 'perto do pescoço',
    dica: 'A barra desce mais ou menos na linha do mamilo, uns 30° abaixo da linha do ombro, com o ombro para baixo (em depressão). Descer na linha do ombro ou mais alto expõe a articulação do ombro.' },
  trava: { nome: 'Cotovelo em cima', verde: 'sem travar', amarelo: 'travou o cotovelo',
    dica: 'Em cima, estenda o cotovelo sem travar (sem o bloqueio total). Travar joga a carga na articulação e pode machucar.' },
  barra: { nome: 'Barra', verde: 'perto do corpo', amarelo: 'um pouco longe', vermelho: 'longe do corpo',
    dica: 'Mantenha a barra deslizando junto às pernas, sobre o meio do pé. Barra longe sobrecarrega a lombar.' },
  quadril1: { nome: 'Saída', verde: 'quadril e peito juntos', amarelo: 'quadril subiu antes', vermelho: 'quadril disparou',
    dica: 'Na saída do chão, o quadril e o peito sobem juntos. Se o quadril dispara primeiro, a lombar faz o trabalho: empurre o chão com as pernas.' },
  lockout: { nome: 'Final', verde: 'quadril estendido', amarelo: 'faltou estender', vermelho: 'não terminou',
    dica: 'Termine cada repetição em pé, com quadril e joelhos estendidos, contraindo os glúteos.' },
  hiper: { nome: 'Tronco no topo', verde: 'alinhado', amarelo: 'jogou para trás',
    dica: 'No topo, fique alinhado. Não precisa jogar o tronco para trás.' },
  amplitude: { nome: 'Amplitude', verde: 'completa', amarelo: 'quase completa', vermelho: 'meia repetição',
    dica: 'Faça o movimento completo em todas as repetições.' },
  desceBarra: { nome: 'Descida', verde: 'barra no peito', amarelo: 'quase no peito', vermelho: 'faltou descer',
    dica: 'Desça a barra até encostar de leve no peito, com controle.' },
  extensao: { nome: 'Extensão', verde: 'braços estendidos', amarelo: 'quase estendidos', vermelho: 'faltou estender',
    dica: 'Estenda bem os cotovelos no fim de cada repetição.' },
  gluteo: { nome: 'Glúteo', verde: 'no banco', vermelho: 'saiu do banco',
    dica: 'Mantenha o glúteo encostado no banco e os pés firmes no chão.' },
  puxa: { nome: 'Puxada', verde: 'barra no alto do peito', amarelo: 'quase', vermelho: 'faltou puxar',
    dica: 'Puxe a barra até o alto do peito levando o cotovelo para baixo (não para trás), peito aberto e abdômen contraído.' },
  inclina: { nome: 'Inclinação', verde: 'até 10°', amarelo: 'inclinou demais', vermelho: 'deitou para trás',
    dica: 'Incline o tronco no máximo 5 a 10° para trás, só o que a máquina pedir. Mais que isso vira remada e tira o trabalho das costas.' },
  pendulo: { nome: 'Tronco', verde: 'parado', amarelo: 'balançou', vermelho: 'fez pêndulo',
    dica: 'Escolha a inclinação no começo e deixe o tronco parado até o fim da série. Ir e voltar com o tronco (pêndulo) usa o embalo e tira o trabalho das costas: abdômen contraído e, se precisar balançar, a carga está alta.' },
  tras: { nome: 'Lombar', verde: 'firme', amarelo: 'levou o tronco para trás', vermelho: 'jogou o tronco para trás',
    dica: 'Ao subir o peso, não leve o tronco para trás arqueando a lombar. Isso sobrecarrega a coluna e quase sempre quer dizer carga alta demais: glúteo e abdômen contraídos, tronco parado.' },
  balanco: { nome: 'Tronco', verde: 'firme', amarelo: 'balançou um pouco', vermelho: 'balançou demais',
    dica: 'Não use o corpo para puxar ou subir o peso: tronco firme e abdômen contraído. Se precisar balançar, a carga está alta.' },
  volta: { nome: 'Volta', verde: 'completa', amarelo: 'curta', vermelho: 'muito curta',
    dica: 'Volte o peso até o ponto de partida antes da próxima repetição.' },
  cotovelo: { nome: 'Cotovelo', verde: 'parado', amarelo: 'mexeu um pouco', vermelho: 'mexeu demais',
    dica: 'Deixe o cotovelo parado, colado ao corpo: só o antebraço se move.' },
  sobe: { nome: 'Subida', verde: 'completa', amarelo: 'quase completa', vermelho: 'faltou subir',
    dica: 'Suba até o fim, contraindo o bíceps no topo.' },
  estende: { nome: 'Embaixo', verde: 'braço estendido', amarelo: 'quase estendido', vermelho: 'não estendeu',
    dica: 'Desça até estender o braço antes de subir de novo.' },
  joelhoLP: { nome: 'Profundidade', verde: 'joelho a ~90°', amarelo: 'quase', vermelho: 'meia repetição',
    dica: 'Desça até o joelho chegar perto de 90°, com controle, sem tirar o quadril do encosto.' },
  pelve: { nome: 'Quadril no encosto', verde: 'firme', amarelo: 'quase descolou', vermelho: 'descolou',
    dica: 'Se o quadril sai do encosto lá embaixo, a lombar arredonda e leva a carga. Desça só até onde o quadril e a lombar continuam colados no banco.' },
  travaJoelho: { nome: 'Joelho em cima', verde: 'sem travar', amarelo: 'travou o joelho',
    dica: 'Em cima, estenda a perna sem travar o joelho. Deixe uma leve flexão para a carga continuar no músculo.' },
  quadrilStiff: { nome: 'Descida', verde: 'completa', amarelo: 'quase completa', vermelho: 'meia repetição',
    dica: 'Leve o quadril para trás e desça a barra até onde a coluna continua reta, sentindo alongar a parte de trás da coxa.' },
  joelhoStiff: { nome: 'Joelhos', verde: 'levemente dobrados', amarelo: 'dobrou bastante', vermelho: 'virou terra',
    dica: 'No stiff o joelho fica levemente dobrado e parado do começo ao fim. Se ele dobra junto com a descida, o exercício vira levantamento terra.' },
  troncoRemada: { nome: 'Tronco', verde: 'inclinado', amarelo: 'pouco inclinado', vermelho: 'quase em pé',
    dica: 'Incline o tronco à frente (bem perto da linha do chão) e mantenha a mesma inclinação a série toda. Tronco alto vira remada alta e tira o trabalho das costas.' },
  puxaRemada: { nome: 'Puxada', verde: 'completa', amarelo: 'quase', vermelho: 'faltou puxar',
    dica: 'Puxe a barra até a altura do umbigo, levando os cotovelos para trás e juntando as escápulas.' },
  topoPelvica: { nome: 'Em cima', verde: 'quadril alinhado', amarelo: 'quase alinhado', vermelho: 'faltou subir',
    dica: 'Suba até o quadril ficar alinhado com o tronco e os joelhos, contraindo os glúteos no topo.' },
  hiperPelvica: { nome: 'Lombar no topo', verde: 'neutra', amarelo: 'arqueou',
    dica: 'Em cima, pare quando o corpo ficar alinhado. Passar da linha arqueia a lombar e tira o trabalho do glúteo: queixo levemente para baixo e costelas "fechadas".' },
  pes: { nome: 'Pés', verde: 'canela vertical', amarelo: 'pés fora do lugar',
    dica: 'Em cima, a canela fica na vertical, com o joelho a uns 90°. Pés muito longe puxam a parte de trás da coxa; muito perto, o quadríceps.' },
  troncoBulgaro: { nome: 'Tronco', verde: 'firme', amarelo: 'inclinou bastante', vermelho: 'desabou',
    dica: 'Tronco levemente inclinado à frente e firme. Se ele desaba, o peso sai da perna da frente.' },
  sobeBulgaro: { nome: 'Subida', verde: 'completa', amarelo: 'quase completa', vermelho: 'faltou subir',
    dica: 'Suba empurrando o chão com a perna da frente até quase estender o joelho.' },
  bracoParado: { nome: 'Braço', verde: 'parado', amarelo: 'mexeu um pouco', vermelho: 'mexeu demais',
    dica: 'Deixe o braço (do ombro ao cotovelo) parado: só o antebraço se move. Se o braço mexe, o ombro está ajudando.' },
  desceTriceps: { nome: 'Descida', verde: 'completa', amarelo: 'quase', vermelho: 'faltou descer',
    dica: 'Desça o peso dobrando bem o cotovelo, com controle, até alongar o tríceps.' },
  estendeJoelho: { nome: 'Extensão', verde: 'perna estendida', amarelo: 'quase estendida', vermelho: 'faltou estender',
    dica: 'Estenda a perna até o fim e segure 1 segundo contraindo a coxa.' },
  quadrilBanco: { nome: 'Quadril', verde: 'no banco', vermelho: 'saiu do banco',
    dica: 'Segure nas alças e mantenha o quadril colado no banco. Se ele sobe, a carga está alta.' },
  flexiona: { nome: 'Flexão', verde: 'completa', amarelo: 'quase completa', vermelho: 'faltou flexionar',
    dica: 'Traga o calcanhar em direção ao glúteo até o fim do movimento.' },
  quadrilSobe: { nome: 'Quadril', verde: 'no banco', amarelo: 'subiu um pouco', vermelho: 'subiu do banco',
    dica: 'Quadril colado no banco o tempo todo. Se ele sobe para ajudar, a lombar entra no movimento: baixe a carga.' },
  controle: { nome: 'Ritmo', verde: 'controlado', amarelo: 'rápido',
    dica: 'Controle a volta do peso, em 1 a 2 segundos. A fase de descida também dá resultado.' },
};

// dicas da metodologia do seu personal (vídeos dele), por exercício e critério
const DICA_EX = {
  triceps: {
    extensao: 'Abaixe os ombros e trave a barra primeiro. Depois estenda o cotovelo até o fim, levando a barra quase até a coxa.',
    cotovelo: 'O ombro não participa: deixe o cotovelo parado ao lado do corpo. Só o antebraço se move.',
    volta: 'Volte até a barra ficar na linha do peito, sem deixar o cabo frouxo, e estenda de novo.',
  },
  rosca: {
    cotovelo: 'Escápula estabilizada e cotovelo parado ao lado do corpo. Se o cotovelo vai para frente, o ombro está ajudando.',
    sobe: 'Suba até o fim mantendo o punho firme e contraia o bíceps lá em cima.',
  },
  puxador: {
    puxa: 'Puxe a barra até um pouco abaixo do queixo, na frente do corpo (nunca atrás da cabeça), levando o cotovelo para baixo, não para trás. Peito aberto e abdômen contraído.',
    extensao: 'Em cima, deixe os braços quase estendidos, mas volte com controle, sem soltar o peso.',
  },
  supino: {
    desceBarra: 'Desça com controle até a barra encostar de leve no peito. Cotovelos uns 30° abaixo da linha do ombro, sem abrir os braços na altura do ombro.',
    extensao: 'Estenda bem os cotovelos em cima, com a barra alinhada ao corpo.',
  },
  terra: {
    barra: 'Comece com a barra colada na canela e puxe na linha do corpo: a barra sobe raspando nas pernas.',
    lockout: 'Termine em pé, quadril estendido e glúteo contraído. Não precisa jogar o tronco para trás.',
  },
};
const DICA_GERAL = {
  legpress: 'Quadril e lombar colados no encosto, pés firmes na plataforma, joelho na linha do pé. Desça até perto de 90° e suba sem travar o joelho.',
  stiff: 'Joelhos levemente dobrados e parados, quadril vai para trás, barra desliza perto das pernas e a coluna fica reta o tempo todo.',
  remada: 'Tronco inclinado e parado, coluna reta, barra sobe até o umbigo com os cotovelos indo para trás.',
  pelvica: 'Escápulas apoiadas no banco, pés firmes, sobe contraindo o glúteo até alinhar o corpo, sem arquear a lombar.',
  bulgaro: 'Peso na perna da frente, tronco firme e levemente inclinado, desce até o joelho de trás chegar perto do chão.',
  testa: 'Braços parados apontando para cima (levemente para trás), só o cotovelo dobra. Cotovelos fechados, sem abrir.',
  frances: 'Cotovelos para cima, perto da cabeça e parados. Abdômen contraído para a lombar não arquear.',
  scott: 'Braço todo apoiado no banco. Sobe até o fim e desce até quase estender, sem soltar o peso embaixo.',
  extensora: 'Costas no encosto, quadril no banco, estende até o fim e volta devagar.',
  flexora: 'Quadril colado no banco, flexiona até o fim e volta devagar, sem deixar o peso bater.',
  triceps: 'Abaixe os ombros, trave a barra e só depois estenda o cotovelo.',
  rosca: 'Polia perto do corpo, escápula estabilizada e punho firme.',
  puxador: 'Pegada não muito aberta, barra na frente do corpo até abaixo do queixo, cotovelo para baixo.',
  supino: 'Ombros para baixo (em depressão), barra descendo na linha do mamilo, uns 30° abaixo da linha do ombro, e cotovelo sem travar em cima.',
  terra: 'Saída com o quadril acima do joelho, coluna alinhada, escápulas fechadas, braços estendidos à frente com pegada pronada e olhar para frente. É uma puxada: a barra sobe colada no corpo.',
};

// ---------------- base comum ----------------
function prepara(quadros, def) {
  if (quadros.length < 8) return { erro: 'Não consegui enxergar o corpo no vídeo. Filme de lado, com o corpo inteiro aparecendo e boa luz.' };
  const Q0 = suaviza(quadros);
  const vis = (lado) => Q0.reduce((s, q) => s + def.req.reduce((z, n) => z + q.lm[LADO[lado][n]].v, 0), 0);
  const lado = vis('esq') >= vis('dir') ? 'esq' : 'dir';
  const I = LADO[lado], pt = (q, n) => q.lm[I[n]];
  const frente = def.frentePe
    ? Math.sign(mediana(Q0.map((q) => pt(q, 'ponta').x - pt(q, 'calcanhar').x))) || 1
    : Math.sign(mediana(Q0.map((q) => pt(q, 'nariz').x - pt(q, 'orelha').x))) || 1;
  const comp = {
    braco: pct(Q0.map((q) => dist(pt(q, 'ombro'), pt(q, 'cotovelo'))), 0.9),
    antebraco: pct(Q0.map((q) => dist(pt(q, 'cotovelo'), pt(q, 'punho'))), 0.9),
    tronco: pct(Q0.map((q) => dist(pt(q, 'quadril'), pt(q, 'ombro'))), 0.9),
    canela: pct(Q0.map((q) => dist(pt(q, 'tornozelo'), pt(q, 'joelho'))), 0.9),
    coxa: pct(Q0.map((q) => dist(pt(q, 'quadril'), pt(q, 'joelho'))), 0.9),
  };
  // trecho válido: pontos visíveis + ponto de apoio parado (ignora chegar e sair do aparelho)
  const visivel = Q0.map((q) => def.req.every((n) => pt(q, n).v > 0.5));
  const ref = comp[def.refComp || 'tronco'];
  const parado = Q0.map((q) => {
    const viz = Q0.filter((z) => Math.abs(z.t - q.t) <= 0.5);
    const xs = viz.map((z) => pt(z, def.ancora).x), ys = viz.map((z) => pt(z, def.ancora).y);
    return faixa(xs) / ref < def.ancoraTol && faixa(ys) / ref < def.ancoraTol;
  });
  const valido = Q0.map((_, i) => visivel[i] && parado[i]);
  let mIni = -1, mFim = -1, iniT = -1, ultOk = -1;
  for (let i = 0; i < Q0.length; i++) {
    if (!valido[i]) continue;
    if (iniT < 0 || (ultOk < i - 1 && Q0[i].t - Q0[ultOk].t > 0.8) || Q0[i].t - Q0[ultOk].t > 2.5) iniT = i;
    ultOk = i;
    if (mIni < 0 || Q0[i].t - Q0[iniT].t > Q0[mFim].t - Q0[mIni].t) { mIni = iniT; mFim = i; }
  }
  if (mIni < 0 || Q0[mFim].t - Q0[mIni].t < 1.5) return { erro: def.erroEnquadre };
  const Q = Q0.slice(mIni, mFim + 1);
  return { Q, I, pt, lado, frente, comp };
}

// repetições pelo sinal (maior = ponto-chave da repetição), com histerese; conta também as curtas
function separaReps(Q, sinal, minAmp) {
  const lo = pct(sinal, 0.05), hi = pct(sinal, 0.95);
  if (hi - lo < minAmp) return null;
  const alto = lo + 0.45 * (hi - lo), baixo = lo + 0.25 * (hi - lo), base = lo + 0.15 * (hi - lo);
  const eps = [];
  let dentro = false, ini = 0;
  for (let i = 0; i < sinal.length; i++) {
    if (!dentro && sinal[i] > alto) { dentro = true; ini = i; }
    else if (dentro && sinal[i] < baixo) { dentro = false; eps.push([ini, i]); }
  }
  if (dentro) eps.push([ini, sinal.length - 1]);
  return eps.map(([a, b], k) => {
    let iC = a; for (let j = a; j <= b; j++) if (sinal[j] > sinal[iC]) iC = j;
    // começo da ida e fim da volta (sinal perto da base, sem passar da repetição vizinha)
    const limA = k ? eps[k - 1][1] : 0, limB = k < eps.length - 1 ? eps[k + 1][0] : sinal.length - 1;
    let iA = a; while (iA > limA && sinal[iA - 1] > base && sinal[iA - 1] <= sinal[iA] + (hi - lo) * 0.05) iA--;
    let iB = b; while (iB < limB && sinal[iB + 1] > base && sinal[iB + 1] <= sinal[iB] + (hi - lo) * 0.05) iB++;
    // vale entre repetições (para medir a posição de partida)
    let iV = limA; for (let j = limA; j <= iC; j++) if (sinal[j] < sinal[iV]) iV = j;
    let iV2 = limB; for (let j = iC; j <= limB; j++) if (sinal[j] < sinal[iV2]) iV2 = j;
    return { iC, iA, iB, iV, iV2, a, b };
  });
}

function fecha(def, ctx, eps, avaliaRep) {
  const { Q } = ctx;
  const repeticoes = eps.map((e, n) => {
    const { crit, medidas } = avaliaRep(e);
    const cs = Object.values(crit), boa = cs.every((v) => v !== 'vermelho') && cs.filter((v) => v === 'amarelo').length <= 1;
    return { n: n + 1, tChave: Q[e.iC].t, tIni: Q[e.a].t, tFim: Q[e.b].t, iC: e.iC, boa, crit, medidas };
  });
  const total = repeticoes.length, boas = repeticoes.filter((r) => r.boa).length;
  const nota = boas / total >= 0.8 ? 'otima' : boas / total >= 0.5 ? 'ajustes' : 'melhorar';
  const dicas = [];
  const chaves = Object.keys(repeticoes[0].crit);
  for (const k of chaves) {
    const v = repeticoes.filter((r) => r.crit[k] === 'vermelho').length, a = repeticoes.filter((r) => r.crit[k] === 'amarelo').length;
    const T = CRIT[k];
    if (v || a) dicas.push({ tipo: v ? 'ruim' : 'atencao', titulo: `${T.nome}: ${(v ? T.vermelho : T.amarelo)} em ${v + a} de ${total}`, texto: DICA_EX[def.tipo]?.[k] || T.dica });
  }
  if (!dicas.length) dicas.push({ tipo: 'ok', titulo: 'Execução dentro do esperado', texto: 'Todas as repetições ficaram dentro dos critérios. Continue assim e evolua a carga com o seu personal.' });
  if (DICA_GERAL[def.tipo]) dicas.push({ tipo: 'info', titulo: 'Metodologia do seu personal', texto: DICA_GERAL[def.tipo] });
  if (def.avisoColuna) dicas.push({ tipo: 'info', titulo: 'Coluna: confira no replay', texto: 'A câmera não enxerga as vértebras. Veja no replay se as costas ficam alinhadas o tempo todo, sem arredondar.' });
  return { tipo: def.tipo, total, boas, nota, dicas, repeticoes, lado: ctx.lado, frente: ctx.frente, indices: ctx.I, quadros: Q,
    trecho: [Q[0].t, Q[Q.length - 1].t], desenho: def.desenho, comp: ctx.comp };
}

// ---------------- cada exercício ----------------
const DEFS = {
  terra: {
    tipo: 'terra', req: ['ombro', 'quadril', 'joelho', 'tornozelo', 'punho'], ancora: 'tornozelo', ancoraTol: 0.3, refComp: 'canela', frentePe: true, avisoColuna: true,
    erroEnquadre: 'Não consegui acompanhar a série. Apoie o celular parado, de lado, com o corpo inteiro e a barra aparecendo, e grave todas as repetições.',
    desenho: { segs: [['tornozelo', 'joelho', null, 'azul'], ['joelho', 'quadril', 'lockout'], ['quadril', 'ombro', 'quadril1'], ['ombro', 'punho', null]], prumo: 'barra', angulo: { a: 'ombro', v: 'quadril', b: 'joelho', rot: 'Quadril', flex: false, crit: 'lockout' } },
    analisa(ctx) {
      const { Q, pt, frente, comp } = ctx, L = LIM.terra;
      const sinal = Q.map((q) => -pt(q, 'punho').y / comp.canela);
      const eps = separaReps(Q, sinal, 0.5);
      if (!eps?.length) return { erro: 'Não vi a barra subir e descer. Confira se o vídeo mostra a série inteira, de lado.' };
      const meioPe = (q) => (pt(q, 'calcanhar').x + pt(q, 'ponta').x) / 2;
      const tronco = (q) => angVertical(pt(q, 'quadril'), pt(q, 'ombro'), frente);
      return fecha(this, ctx, eps, (e) => {
        const C = Q[e.iC];
        // subida: do vale até o topo
        const sub = Q.slice(e.iV, e.iC + 1);
        const longe = Math.max(0, ...sub.filter((q) => pt(q, 'punho').y > pt(q, 'quadril').y).map((q) => ((pt(q, 'punho').x - meioPe(q)) * frente) / comp.canela));
        // quadril primeiro: o tronco deita mais no começo da subida (primeiros 40%)
        const t0 = tronco(Q[e.iV]);
        const ini = sub.slice(0, Math.max(2, Math.ceil(sub.length * 0.4)));
        const deitou = ini.length ? Math.max(0, ...ini.map((q) => tronco(q) - t0)) : 0;
        const flexQ = 180 - angEntre(pt(C, 'ombro'), pt(C, 'quadril'), pt(C, 'joelho'));
        const flexJ = 180 - angEntre(pt(C, 'quadril'), pt(C, 'joelho'), pt(C, 'tornozelo'));
        // saída (fundo): quadril acima do joelho e ombro sobre/à frente da barra; quadril baixo + ombro atrás = agachamento de terra
        const V = Q[e.iV], coxa = dist(pt(V, 'quadril'), pt(V, 'joelho')) || comp.canela;
        const altQ = (pt(V, 'joelho').y - pt(V, 'quadril').y) / coxa;
        const ombroBarra = ((pt(V, 'ombro').x - pt(V, 'punho').x) * frente) / coxa;
        const troncoSaida = tronco(V);
        const saida = altQ < L.saidaQuadril[1] || ombroBarra < -0.15 ? 'vermelho' : altQ < L.saidaQuadril[0] ? 'amarelo' : 'verde';
        const tTopo = tronco(C);
        const descida = Q[e.iB].t - Q[e.iC].t;
        const lock = flexQ <= L.lockoutQuadril[0] && flexJ <= L.lockoutJoelho ? 'verde' : flexQ <= L.lockoutQuadril[1] ? 'amarelo' : 'vermelho';
        return {
          crit: { saida, costas: troncoSaida > L.saidaTronco ? 'amarelo' : 'verde',
            barra: cor(longe, L.barraLonge[0], L.barraLonge[1], true), quadril1: cor(deitou, L.quadrilPrimeiro[0], L.quadrilPrimeiro[1], true), lockout: lock,
            hiper: tTopo < L.hiperext ? 'amarelo' : 'verde', controle: descida >= L.descida ? 'verde' : 'amarelo' },
          medidas: { altQ, ombroBarra, troncoSaida, longe, deitou, flexQ, flexJ, tTopo, descida },
        };
      });
    },
  },
  supino: {
    tipo: 'supino', req: ['ombro', 'cotovelo', 'punho', 'quadril'], ancora: 'ombro', ancoraTol: 0.3,
    erroEnquadre: 'Não consegui acompanhar a série. Apoie o celular de lado para o banco, na altura do banco, mostrando do quadril até a barra, e grave a série toda.',
    desenho: { segs: [['quadril', 'ombro', 'gluteo'], ['ombro', 'cotovelo', 'desceBarra'], ['cotovelo', 'punho', 'desceBarra']], angulo: { a: 'ombro', v: 'cotovelo', b: 'punho', rot: 'Cotovelo', crit: 'desceBarra' } },
    analisa(ctx) {
      const { Q, pt, comp } = ctx, L = LIM.supino;
      const sinal = Q.map((q) => pt(q, 'punho').y / comp.braco); // barra mais baixa = maior
      const eps = separaReps(Q, sinal, 0.5);
      if (!eps?.length) return { erro: 'Não vi a barra subir e descer. Confira se o vídeo mostra a série inteira, de lado.' };
      const baseQuadril = pct(Q.map((q) => pt(q, 'quadril').y), 0.7);
      return fecha(this, ctx, eps, (e) => {
        const C = Q[e.iC];
        const desce = (pt(C, 'cotovelo').y - pt(C, 'ombro').y) / comp.braco; // + = cotovelo abaixo do ombro
        const viz = Q.slice(e.iV, e.iV2 + 1);
        const ext = Math.max(...viz.map((q) => angEntre(pt(q, 'ombro'), pt(q, 'cotovelo'), pt(q, 'punho'))));
        const subiuQuadril = Math.max(...Q.slice(e.a, e.b + 1).map((q) => (baseQuadril - pt(q, 'quadril').y) / comp.tronco));
        const descida = Q[e.iC].t - Q[e.iA].t;
        const ox = pt(C, 'quadril').x - pt(C, 'ombro').x, oy = pt(C, 'quadril').y - pt(C, 'ombro').y, L2 = ox * ox + oy * oy || 1;
        const linha = ((pt(C, 'punho').x - pt(C, 'ombro').x) * ox + (pt(C, 'punho').y - pt(C, 'ombro').y) * oy) / L2;
        return {
          crit: { linhaBarra: cor(linha, L.linhaBarra[0], L.linhaBarra[1]), trava: ext >= L.trava ? 'amarelo' : 'verde', desceBarra: cor(desce, L.cotoveloDesce[0], L.cotoveloDesce[1]), extensao: cor(ext, L.extensao[0], L.extensao[1]),
            gluteo: subiuQuadril > L.gluteo ? 'vermelho' : 'verde', controle: descida >= L.descida ? 'verde' : 'amarelo' },
          medidas: { linha, desce, ext, subiuQuadril, descida, cotovelo: angEntre(pt(C, 'ombro'), pt(C, 'cotovelo'), pt(C, 'punho')) },
        };
      });
    },
  },
  puxador: {
    tipo: 'puxador', req: ['ombro', 'cotovelo', 'punho', 'quadril'], ancora: 'quadril', ancoraTol: 0.25,
    erroEnquadre: 'Não consegui acompanhar a série. Apoie o celular de lado para o aparelho, mostrando do quadril até a barra lá em cima, e grave a série toda.',
    desenho: { segs: [['quadril', 'ombro', 'pendulo'], ['ombro', 'cotovelo', 'puxa'], ['cotovelo', 'punho', 'puxa']], angulo: { a: 'ombro', v: 'cotovelo', b: 'punho', rot: 'Cotovelo', crit: 'puxa' } },
    analisa(ctx) {
      const { Q, pt, frente, comp } = ctx, L = LIM.puxador;
      const cot = Q.map((q) => angEntre(pt(q, 'ombro'), pt(q, 'cotovelo'), pt(q, 'punho')));
      const sinal = cot.map((a) => (180 - a) / 45); // mais dobrado = barra embaixo
      const tronco = (q) => angVertical(pt(q, 'quadril'), pt(q, 'ombro'), frente);
      const eps = filtraReps(Q, separaReps(Q, sinal, 0.6) || [], (q) => Math.abs(tronco(q)) < 40);
      if (!eps?.length) return { erro: 'Não vi a puxada acontecer. Confira se o vídeo mostra a série inteira, de lado.' };
      return fecha(this, ctx, eps, (e) => {
        const C = Q[e.iC];
        const barra = (pt(C, 'punho').y - pt(C, 'ombro').y) / comp.braco; // 0 = punho na altura do ombro
        const ext = Math.max(...cot.slice(e.iV, e.iV2 + 1));
        const tr = Q.slice(e.iA, e.iB + 1).map(tronco); // ida e volta: tronco parado na inclinação escolhida
        const balanco = faixaRob(tr);
        const volta = Q[e.iB].t - Q[e.iC].t;
        const inclina = Math.max(0, -tronco(C)); // graus para trás no fim da puxada
        return {
          crit: { puxa: cor(barra, L.barraDesce[0], L.barraDesce[1]), extensao: cor(ext, L.extensao[0], L.extensao[1]),
            inclina: cor(inclina, L.inclina[0], L.inclina[1], true),
            pendulo: cor(balanco, L.balanco[0], L.balanco[1], true), controle: volta >= L.volta ? 'verde' : 'amarelo' },
          medidas: { barra, ext, inclina, balanco, volta, cotovelo: cot[e.iC] },
        };
      });
    },
  },
  triceps: {
    tipo: 'triceps', req: ['ombro', 'cotovelo', 'punho', 'quadril'], ancora: 'quadril', ancoraTol: 0.25,
    erroEnquadre: 'Não consegui acompanhar a série. Apoie o celular de lado, mostrando da cabeça até o quadril e o braço inteiro, e grave a série toda.',
    desenho: { segs: [['quadril', 'ombro', 'pendulo'], ['ombro', 'cotovelo', 'cotovelo'], ['cotovelo', 'punho', 'extensao']], angulo: { a: 'ombro', v: 'cotovelo', b: 'punho', rot: 'Cotovelo', crit: 'extensao' } },
    analisa(ctx) {
      const { Q, pt, frente, comp } = ctx, L = LIM.triceps;
      const cot = Q.map((q) => angEntre(pt(q, 'ombro'), pt(q, 'cotovelo'), pt(q, 'punho')));
      const tronco = (q) => angVertical(pt(q, 'quadril'), pt(q, 'ombro'), frente);
      // mãos acima do ombro = pegando ou soltando a barra lá em cima
      const eps = filtraReps(Q, separaReps(Q, cot.map((a) => a / 45), 0.6) || [], (q) => pt(q, 'punho').y > pt(q, 'ombro').y && Math.abs(tronco(q)) < 45);
      if (!eps?.length) return { erro: 'Não vi o movimento do cotovelo. Confira se o vídeo mostra a série inteira, de lado.' };
      const posCot = (q) => ((pt(q, 'cotovelo').x - pt(q, 'ombro').x) * frente) / comp.braco;
      return fecha(this, ctx, eps, (e) => {
        const viz = Q.slice(e.iV, e.iC + 1);
        const ext = cot[e.iC], volta = Math.min(...cot.slice(e.iV, e.iV2 + 1));
        const mexeu = faixa(viz.map(posCot)), balanco = faixaRob(Q.slice(e.iA, e.iB + 1).map(tronco));
        const t = Q[e.iB].t - Q[e.iC].t;
        return {
          crit: { extensao: cor(ext, L.extensao[0], L.extensao[1]), volta: cor(volta, L.volta[0], L.volta[1], true),
            cotovelo: cor(mexeu, L.cotovelo[0], L.cotovelo[1], true), pendulo: cor(balanco, L.tronco[0], L.tronco[1], true), controle: t >= L.volta_t ? 'verde' : 'amarelo' },
          medidas: { ext, volta, mexeu, balanco, t, cotovelo: ext },
        };
      });
    },
  },
  rosca: {
    tipo: 'rosca', req: ['ombro', 'cotovelo', 'punho', 'quadril'], ancora: 'quadril', ancoraTol: 0.25,
    erroEnquadre: 'Não consegui acompanhar a série. Apoie o celular de lado, mostrando da cabeça até o quadril e o braço inteiro, e grave a série toda.',
    desenho: { segs: [['quadril', 'ombro', 'pendulo'], ['ombro', 'cotovelo', 'cotovelo'], ['cotovelo', 'punho', 'sobe']], angulo: { a: 'ombro', v: 'cotovelo', b: 'punho', rot: 'Cotovelo', crit: 'sobe' } },
    analisa(ctx) {
      const { Q, pt, frente, comp } = ctx, L = LIM.rosca;
      const cot = Q.map((q) => angEntre(pt(q, 'ombro'), pt(q, 'cotovelo'), pt(q, 'punho')));
      const tronco = (q) => angVertical(pt(q, 'quadril'), pt(q, 'ombro'), frente);
      // tronco muito inclinado = pegando ou largando o peso no chão
      const eps = filtraReps(Q, separaReps(Q, cot.map((a) => (180 - a) / 45), 0.6) || [], (q) => Math.abs(tronco(q)) < 35);
      if (!eps?.length) return { erro: 'Não vi o movimento do cotovelo. Confira se o vídeo mostra a série inteira, de lado.' };
      const posCot = (q) => ((pt(q, 'cotovelo').x - pt(q, 'ombro').x) * frente) / comp.braco;
      return fecha(this, ctx, eps, (e) => {
        const viz = Q.slice(e.iV, e.iC + 1);
        const topo = cot[e.iC], baixo = Math.max(...cot.slice(e.iV, e.iV2 + 1));
        const mexeu = faixa(viz.map(posCot)), balanco = faixaRob(Q.slice(e.iA, e.iB + 1).map(tronco));
        const descida = Q[e.iB].t - Q[e.iC].t;
        const tras = Math.max(0, tronco(Q[e.iV]) - Math.min(...viz.map(tronco))); // quanto o tronco foi para trás na subida
        return {
          crit: { sobe: cor(topo, L.sobe[0], L.sobe[1], true), estende: cor(baixo, L.estende[0], L.estende[1]),
            pendulo: cor(balanco, L.tronco[0], L.tronco[1], true), tras: cor(tras, L.tras[0], L.tras[1], true), cotovelo: cor(mexeu, L.cotovelo[0], L.cotovelo[1], true), controle: descida >= L.descida ? 'verde' : 'amarelo' },
          medidas: { topo, baixo, mexeu, balanco, tras, descida, cotovelo: topo },
        };
      });
    },
  },
};


// ---------------- em teste: gabarito TorqueLabs + padrão do Donaldo (calibrar com vídeos reais) ----------------
const flexJ = (pt, q) => 180 - angEntre(pt(q, 'quadril'), pt(q, 'joelho'), pt(q, 'tornozelo'));
const flexQ = (pt, q) => 180 - angEntre(pt(q, 'ombro'), pt(q, 'quadril'), pt(q, 'joelho'));
const angBraco = (pt, q) => grau(Math.atan2(pt(q, 'cotovelo').x - pt(q, 'ombro').x, pt(q, 'cotovelo').y - pt(q, 'ombro').y));
const ERRO_LADO = (o) => `Não consegui acompanhar a série. Apoie o celular parado, de lado, mostrando ${o}, e grave a série toda.`;
Object.assign(DEFS, {
  legpress: {
    tipo: 'legpress', req: ['ombro', 'quadril', 'joelho', 'tornozelo'], ancora: 'quadril', ancoraTol: 0.3, refComp: 'coxa',
    erroEnquadre: ERRO_LADO('do ombro até os pés na plataforma'),
    desenho: { segs: [['ombro', 'quadril', 'pelve'], ['quadril', 'joelho', 'joelhoLP'], ['joelho', 'tornozelo', 'joelhoLP']], angulo: { a: 'quadril', v: 'joelho', b: 'tornozelo', rot: 'Joelho', crit: 'joelhoLP' } },
    analisa(ctx) {
      const { Q, pt } = ctx, L = LIM.legpress;
      const fj = Q.map((q) => flexJ(pt, q));
      const eps = separaReps(Q, fj.map((a) => a / 45), 0.6);
      if (!eps?.length) return { erro: 'Não vi a plataforma descer e subir. Confira se o vídeo mostra a série inteira, de lado.' };
      return fecha(this, ctx, eps, (e) => {
        const C = Q[e.iC], j = fj[e.iC], fq = flexQ(pt, C), topo = Math.min(...fj.slice(e.iV, e.iV2 + 1)), desc = Q[e.iC].t - Q[e.iA].t;
        return { crit: { joelhoLP: cor(j, L.joelho[0], L.joelho[1]), pelve: cor(fq, L.quadril[0], L.quadril[1], true), travaJoelho: topo < L.trava ? 'amarelo' : 'verde', controle: desc >= L.descida ? 'verde' : 'amarelo' },
          medidas: { joelho: j, quadril: fq, topo, desc } };
      });
    },
  },
  stiff: {
    tipo: 'stiff', req: ['ombro', 'quadril', 'joelho', 'tornozelo', 'punho'], ancora: 'tornozelo', ancoraTol: 0.3, refComp: 'canela', frentePe: true, avisoColuna: true,
    erroEnquadre: ERRO_LADO('o corpo inteiro e a barra'),
    desenho: { segs: [['tornozelo', 'joelho', 'joelhoStiff'], ['joelho', 'quadril', 'joelhoStiff'], ['quadril', 'ombro', 'quadrilStiff'], ['ombro', 'punho', 'barra']], angulo: { a: 'ombro', v: 'quadril', b: 'joelho', rot: 'Quadril', crit: 'quadrilStiff' } },
    analisa(ctx) {
      const { Q, pt, frente, comp } = ctx, L = LIM.stiff;
      const fq = Q.map((q) => flexQ(pt, q));
      const eps = separaReps(Q, fq.map((a) => a / 45), 0.6);
      if (!eps?.length) return { erro: 'Não vi o tronco descer e subir. Confira se o vídeo mostra a série inteira, de lado.' };
      return fecha(this, ctx, eps, (e) => {
        const C = Q[e.iC], q = fq[e.iC], j = flexJ(pt, C);
        const longe = Math.abs((pt(C, 'punho').x - pt(C, 'joelho').x) * frente) / comp.canela;
        const topo = Math.min(...fq.slice(e.iV, e.iV2 + 1)), desc = Q[e.iC].t - Q[e.iA].t;
        return { crit: { quadrilStiff: cor(q, L.quadril[0], L.quadril[1]), joelhoStiff: cor(j, L.joelho[0], L.joelho[1], true), barra: cor(longe, L.barra[0], L.barra[1], true),
            lockout: cor(topo, L.lockout[0], L.lockout[1], true), controle: desc >= L.descida ? 'verde' : 'amarelo' },
          medidas: { quadril: q, joelho: j, longe, topo, desc } };
      });
    },
  },
  remada: {
    tipo: 'remada', req: ['ombro', 'cotovelo', 'punho', 'quadril', 'joelho'], ancora: 'quadril', ancoraTol: 0.3, avisoColuna: true,
    erroEnquadre: ERRO_LADO('do joelho até a cabeça, com o braço inteiro'),
    desenho: { segs: [['joelho', 'quadril', null, 'azul'], ['quadril', 'ombro', 'troncoRemada'], ['ombro', 'cotovelo', 'puxaRemada'], ['cotovelo', 'punho', 'puxaRemada']], angulo: { a: 'ombro', v: 'cotovelo', b: 'punho', rot: 'Cotovelo', crit: 'puxaRemada' } },
    analisa(ctx) {
      const { Q, pt, frente, comp } = ctx, L = LIM.remada;
      const cot = Q.map((q) => angEntre(pt(q, 'ombro'), pt(q, 'cotovelo'), pt(q, 'punho')));
      const tronco = (q) => Math.abs(angVertical(pt(q, 'quadril'), pt(q, 'ombro'), frente));
      const eps = filtraReps(Q, separaReps(Q, cot.map((a) => (180 - a) / 45), 0.6) || [], (q) => tronco(q) > 15);
      if (!eps?.length) return { erro: 'Não vi a remada acontecer. Confira se o vídeo mostra a série inteira, de lado.' };
      return fecha(this, ctx, eps, (e) => {
        const tr = Q.slice(e.iA, e.iB + 1).map(tronco), t = tronco(Q[e.iC]);
        const ext = Math.max(...cot.slice(e.iV, e.iV2 + 1)), volta = Q[e.iB].t - Q[e.iC].t;
        return { crit: { troncoRemada: cor(t, L.tronco[0], L.tronco[1]), puxaRemada: cor(cot[e.iC], L.puxa[0], L.puxa[1], true), extensao: cor(ext, L.extensao[0], L.extensao[1]),
            pendulo: cor(faixaRob(tr), L.balanco[0], L.balanco[1], true), controle: volta >= L.volta ? 'verde' : 'amarelo' },
          medidas: { tronco: t, cotovelo: cot[e.iC], ext, balanco: faixaRob(tr), volta } };
      });
    },
  },
  pelvica: {
    tipo: 'pelvica', req: ['ombro', 'quadril', 'joelho', 'tornozelo'], ancora: 'tornozelo', ancoraTol: 0.3, refComp: 'canela', frentePe: true,
    erroEnquadre: ERRO_LADO('dos ombros (no banco) até os pés'),
    desenho: { segs: [['ombro', 'quadril', 'topoPelvica'], ['quadril', 'joelho', 'topoPelvica'], ['joelho', 'tornozelo', 'pes']], angulo: { a: 'ombro', v: 'quadril', b: 'joelho', rot: 'Quadril', crit: 'topoPelvica' } },
    analisa(ctx) {
      const { Q, pt, comp } = ctx, L = LIM.pelvica;
      const ang = Q.map((q) => angEntre(pt(q, 'ombro'), pt(q, 'quadril'), pt(q, 'joelho')));
      const eps = separaReps(Q, ang.map((a) => a / 45), 0.5);
      if (!eps?.length) return { erro: 'Não vi o quadril subir e descer. Confira se o vídeo mostra a série inteira, de lado.' };
      return fecha(this, ctx, eps, (e) => {
        const C = Q[e.iC], o = pt(C, 'ombro'), j = pt(C, 'joelho'), h = pt(C, 'quadril');
        // quadril acima da linha ombro-joelho (y menor = mais alto) = passou da linha (lombar arqueada)
        const yLinha = o.y + ((h.x - o.x) / ((j.x - o.x) || 1e-6)) * (j.y - o.y), passou = (yLinha - h.y) / comp.tronco;
        const kj = angEntre(pt(C, 'quadril'), pt(C, 'joelho'), pt(C, 'tornozelo'));
        const baixo = Math.min(...ang.slice(e.iV, e.iV2 + 1)), desc = Q[e.iB].t - Q[e.iC].t;
        return { crit: { topoPelvica: cor(ang[e.iC], L.topo[0], L.topo[1]), hiperPelvica: passou > L.hiper ? 'amarelo' : 'verde',
            pes: kj >= L.joelho[0] && kj <= L.joelho[1] ? 'verde' : 'amarelo', amplitude: cor(baixo, L.desce[0], L.desce[1], true), controle: desc >= L.descida ? 'verde' : 'amarelo' },
          medidas: { quadril: ang[e.iC], passou, joelho: kj, baixo, desc } };
      });
    },
  },
  bulgaro: {
    tipo: 'bulgaro', req: ['ombro', 'quadril', 'joelho', 'tornozelo'], ancora: 'tornozelo', ancoraTol: 0.35, refComp: 'canela',
    erroEnquadre: ERRO_LADO('o corpo inteiro, com o banco e os dois pés'),
    desenho: { segs: [['tornozelo', 'joelho', 'amplitude'], ['joelho', 'quadril', 'amplitude'], ['quadril', 'ombro', 'troncoBulgaro']], angulo: { a: 'quadril', v: 'joelho', b: 'tornozelo', rot: 'Joelho', crit: 'amplitude' } },
    analisa(ctx) {
      const { Q, I, pt, frente, comp } = ctx, L = LIM.bulgaro;
      // perna da frente = tornozelo mais baixo (o de trás fica no banco)
      const outro = LADO[I === LADO.esq ? 'dir' : 'esq'];
      const baixo = mediana(Q.map((q) => q.lm[I.tornozelo].y)) >= mediana(Q.map((q) => q.lm[outro.tornozelo].y)) ? I : outro;
      const P = (q, n) => q.lm[baixo[n]];
      const fj = Q.map((q) => 180 - angEntre(P(q, 'quadril'), P(q, 'joelho'), P(q, 'tornozelo')));
      const eps = separaReps(Q, fj.map((a) => a / 45), 0.6);
      if (!eps?.length) return { erro: 'Não vi você descer e subir. Confira se o vídeo mostra a série inteira, de lado.' };
      const tronco = (q) => Math.abs(angVertical(pt(q, 'quadril'), pt(q, 'ombro'), frente));
      return fecha(this, ctx, eps, (e) => {
        const t = tronco(Q[e.iC]), topo = Math.min(...fj.slice(e.iV, e.iV2 + 1)), desc = Q[e.iC].t - Q[e.iA].t;
        return { crit: { amplitude: cor(fj[e.iC], L.joelho[0], L.joelho[1]), troncoBulgaro: cor(t, L.tronco[0], L.tronco[1], true), sobeBulgaro: cor(topo, L.sobe[0], L.sobe[1], true), controle: desc >= L.descida ? 'verde' : 'amarelo' },
          medidas: { joelho: fj[e.iC], tronco: t, topo, desc } };
      });
    },
  },
  testa: {
    tipo: 'testa', req: ['ombro', 'cotovelo', 'punho'], ancora: 'ombro', ancoraTol: 0.3, refComp: 'braco',
    erroEnquadre: ERRO_LADO('do quadril até as mãos, com o braço inteiro'),
    desenho: { segs: [['quadril', 'ombro', null, 'azul'], ['ombro', 'cotovelo', 'bracoParado'], ['cotovelo', 'punho', 'desceTriceps']], angulo: { a: 'ombro', v: 'cotovelo', b: 'punho', rot: 'Cotovelo', crit: 'desceTriceps' } },
    analisa(ctx) { return triBraco(this, ctx, LIM.testa, false); },
  },
  frances: {
    tipo: 'frances', req: ['ombro', 'cotovelo', 'punho', 'quadril'], ancora: 'quadril', ancoraTol: 0.25,
    erroEnquadre: ERRO_LADO('do quadril até as mãos lá em cima'),
    desenho: { segs: [['quadril', 'ombro', 'tras'], ['ombro', 'cotovelo', 'bracoParado'], ['cotovelo', 'punho', 'desceTriceps']], angulo: { a: 'ombro', v: 'cotovelo', b: 'punho', rot: 'Cotovelo', crit: 'desceTriceps' } },
    analisa(ctx) { return triBraco(this, ctx, LIM.frances, true); },
  },
  scott: {
    tipo: 'scott', req: ['ombro', 'cotovelo', 'punho'], ancora: 'cotovelo', ancoraTol: 0.3, refComp: 'braco',
    erroEnquadre: ERRO_LADO('do ombro até a mão, com o banco Scott'),
    desenho: { segs: [['ombro', 'cotovelo', null, 'azul'], ['cotovelo', 'punho', 'sobe']], angulo: { a: 'ombro', v: 'cotovelo', b: 'punho', rot: 'Cotovelo', crit: 'sobe' } },
    analisa(ctx) {
      const { Q, pt } = ctx, L = LIM.scott;
      const cot = Q.map((q) => angEntre(pt(q, 'ombro'), pt(q, 'cotovelo'), pt(q, 'punho')));
      const eps = separaReps(Q, cot.map((a) => (180 - a) / 45), 0.6);
      if (!eps?.length) return { erro: 'Não vi o movimento do cotovelo. Confira se o vídeo mostra a série inteira, de lado.' };
      return fecha(this, ctx, eps, (e) => {
        const topo = cot[e.iC], baixo = Math.max(...cot.slice(e.iV, e.iV2 + 1)), desc = Q[e.iB].t - Q[e.iC].t;
        return { crit: { sobe: cor(topo, L.sobe[0], L.sobe[1], true), estende: cor(baixo, L.estende[0], L.estende[1]), controle: desc >= L.descida ? 'verde' : 'amarelo' },
          medidas: { topo, baixo, desc, cotovelo: topo } };
      });
    },
  },
  extensora: {
    tipo: 'extensora', req: ['quadril', 'joelho', 'tornozelo'], ancora: 'quadril', ancoraTol: 0.25, refComp: 'coxa',
    erroEnquadre: ERRO_LADO('do quadril até os pés'),
    desenho: { segs: [['ombro', 'quadril', 'quadrilBanco'], ['quadril', 'joelho', null, 'azul'], ['joelho', 'tornozelo', 'estendeJoelho']], angulo: { a: 'quadril', v: 'joelho', b: 'tornozelo', rot: 'Joelho', crit: 'estendeJoelho' } },
    analisa(ctx) {
      const { Q, pt, comp } = ctx, L = LIM.extensora;
      const ang = Q.map((q) => angEntre(pt(q, 'quadril'), pt(q, 'joelho'), pt(q, 'tornozelo')));
      const eps = separaReps(Q, ang.map((a) => a / 45), 0.6);
      if (!eps?.length) return { erro: 'Não vi a perna estender e voltar. Confira se o vídeo mostra a série inteira, de lado.' };
      const baseQ = pct(Q.map((q) => pt(q, 'quadril').y), 0.7);
      return fecha(this, ctx, eps, (e) => {
        const sub = Math.max(...Q.slice(e.a, e.b + 1).map((q) => (baseQ - pt(q, 'quadril').y) / comp.coxa));
        const volta = Math.min(...ang.slice(e.iV, e.iV2 + 1)), desc = Q[e.iB].t - Q[e.iC].t;
        return { crit: { estendeJoelho: cor(ang[e.iC], L.estende[0], L.estende[1]), quadrilBanco: sub > L.quadril ? 'vermelho' : 'verde', volta: cor(volta, L.volta[0], L.volta[1], true), controle: desc >= L.descida ? 'verde' : 'amarelo' },
          medidas: { joelho: ang[e.iC], subiu: sub, volta, desc } };
      });
    },
  },
  flexora: {
    tipo: 'flexora', req: ['quadril', 'joelho', 'tornozelo'], ancora: 'joelho', ancoraTol: 0.3, refComp: 'coxa',
    erroEnquadre: ERRO_LADO('do ombro até os pés, deitado no aparelho'),
    desenho: { segs: [['ombro', 'quadril', 'quadrilSobe'], ['quadril', 'joelho', 'quadrilSobe'], ['joelho', 'tornozelo', 'flexiona']], angulo: { a: 'quadril', v: 'joelho', b: 'tornozelo', rot: 'Joelho', crit: 'flexiona' } },
    analisa(ctx) {
      const { Q, pt, comp } = ctx, L = LIM.flexora;
      const fj = Q.map((q) => flexJ(pt, q));
      const eps = separaReps(Q, fj.map((a) => a / 45), 0.6);
      if (!eps?.length) return { erro: 'Não vi a perna flexionar e voltar. Confira se o vídeo mostra a série inteira, de lado.' };
      const baseQ = pct(Q.map((q) => pt(q, 'quadril').y), 0.7);
      return fecha(this, ctx, eps, (e) => {
        const sub = Math.max(...Q.slice(e.a, e.b + 1).map((q) => (baseQ - pt(q, 'quadril').y) / comp.coxa));
        const volta = Math.min(...fj.slice(e.iV, e.iV2 + 1)), desc = Q[e.iB].t - Q[e.iC].t;
        return { crit: { flexiona: cor(fj[e.iC], L.flexiona[0], L.flexiona[1]), quadrilSobe: cor(sub, L.quadril[0], L.quadril[1], true), volta: cor(volta, L.volta[0], L.volta[1], true), controle: desc >= L.descida ? 'verde' : 'amarelo' },
          medidas: { joelho: fj[e.iC], subiu: sub, volta, desc } };
      });
    },
  },
});
// tríceps testa e francês: braço parado, só o cotovelo dobra
function triBraco(def, ctx, L, comTronco) {
  const { Q, pt, frente } = ctx;
  const cot = Q.map((q) => angEntre(pt(q, 'ombro'), pt(q, 'cotovelo'), pt(q, 'punho')));
  const eps = separaReps(Q, cot.map((a) => (180 - a) / 45), 0.6);
  if (!eps?.length) return { erro: 'Não vi o movimento do cotovelo. Confira se o vídeo mostra a série inteira, de lado.' };
  const tronco = (q) => angVertical(pt(q, 'quadril'), pt(q, 'ombro'), frente);
  return fecha(def, ctx, eps, (e) => {
    const br = faixaRob(Q.slice(e.iA, e.iB + 1).map((q) => angBraco(pt, q)));
    const ext = Math.max(...cot.slice(e.iV, e.iV2 + 1)), desc = Q[e.iC].t - Q[e.iA].t;
    const crit = { desceTriceps: cor(cot[e.iC], L.desce[0], L.desce[1], true), extensao: cor(ext, L.extensao[0], L.extensao[1]), bracoParado: cor(br, L.braco[0], L.braco[1], true), controle: desc >= L.descida ? 'verde' : 'amarelo' };
    const medidas = { cotovelo: cot[e.iC], ext, braco: br, desc };
    if (comTronco) { const viz = Q.slice(e.iV, e.iC + 1).map(tronco); medidas.tras = Math.max(0, tronco(Q[e.iV]) - Math.min(...viz)); crit.tras = cor(medidas.tras, L.tras[0], L.tras[1], true); }
    return { crit, medidas };
  });
}
export const NOME_TIPO = { terra: 'levantamento terra', supino: 'supino', puxador: 'puxador', triceps: 'tríceps na polia', rosca: 'rosca direta',
  legpress: 'leg press 45°', stiff: 'stiff', remada: 'remada curvada', pelvica: 'elevação pélvica', bulgaro: 'agachamento búlgaro', testa: 'tríceps testa', frances: 'tríceps francês', scott: 'rosca Scott', extensora: 'cadeira extensora', flexora: 'mesa flexora' };
export const COMO_FILMAR = {
  terra: ['Celular parado, <b>de lado</b>, na altura do quadril, a uns 2 a 3 metros.', 'Corpo inteiro e a barra aparecendo: <b>dos pés à cabeça</b>.'],
  supino: ['Celular parado, <b>de lado para o banco</b>, na altura do banco.', 'Precisa aparecer do <b>quadril até a barra</b> lá em cima.'],
  puxador: ['Celular parado, <b>de lado para o aparelho</b>.', 'Precisa aparecer do <b>quadril até a barra</b> com os braços esticados.'],
  triceps: ['Celular parado, <b>de lado</b> para você, na altura do peito.', 'Precisa aparecer da <b>cabeça até o quadril</b>, com o braço inteiro.'],
  rosca: ['Celular parado, <b>de lado</b> para você, na altura do peito.', 'Precisa aparecer da <b>cabeça até o quadril</b>, com o braço inteiro.'],
  legpress: ['Celular parado, <b>de lado para o aparelho</b>, na altura do banco.', 'Precisa aparecer do <b>ombro até os pés</b> na plataforma.'],
  stiff: ['Celular parado, <b>de lado</b>, na altura do quadril, a uns 2 a 3 metros.', 'Corpo inteiro e a barra aparecendo: <b>dos pés à cabeça</b>.'],
  remada: ['Celular parado, <b>de lado</b>, na altura do quadril, a uns 2 a 3 metros.', 'Precisa aparecer do <b>joelho até a cabeça</b>, com o braço inteiro.'],
  pelvica: ['Celular parado, <b>de lado</b>, na altura do banco.', 'Precisa aparecer dos <b>ombros (no banco) até os pés</b>.'],
  bulgaro: ['Celular parado, <b>de lado</b>, na altura do quadril, a uns 2 a 3 metros.', 'Corpo inteiro aparecendo, com <b>os dois pés e o banco</b>.'],
  testa: ['Celular parado, <b>de lado para o banco</b>, na altura do banco.', 'Precisa aparecer do <b>quadril até as mãos</b>, com o braço inteiro.'],
  frances: ['Celular parado, <b>de lado</b> para você, na altura do peito.', 'Precisa aparecer do <b>quadril até as mãos lá em cima</b>.'],
  scott: ['Celular parado, <b>de lado</b> para o banco Scott.', 'Precisa aparecer do <b>ombro até a mão</b>, com o braço inteiro.'],
  extensora: ['Celular parado, <b>de lado para o aparelho</b>, na altura do banco.', 'Precisa aparecer do <b>quadril até os pés</b>.'],
  flexora: ['Celular parado, <b>de lado para o aparelho</b>, na altura do banco.', 'Precisa aparecer do <b>ombro até os pés</b>.'],
};

export function analisaSerie(dados, tipo) {
  const def = DEFS[tipo];
  const ctx = prepara(dados.quadros, def);
  if (ctx.erro) return ctx;
  return def.analisa(ctx);
}

export function resumoSerie(r) {
  return {
    tipo: r.tipo, total: r.total, boas: r.boas, nota: r.nota,
    dicas: r.dicas.filter((d) => d.tipo !== 'info').map((d) => ({ tipo: d.tipo, titulo: d.titulo })),
    reps: r.repeticoes.map((x) => ({ n: x.n, boa: x.boa, crit: x.crit, medidas: Object.fromEntries(Object.entries(x.medidas).map(([k, v]) => [k, Math.round(v * 100) / 100])) })),
  };
}
