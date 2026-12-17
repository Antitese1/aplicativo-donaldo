import './compat.js';
// veio do app de treino: botão para voltar
// fotos: data das últimas fotos de progresso (vem do app de treino; '0' = nunca tirou)
const DE_TREINO = new URLSearchParams(location.search).get('de') === 'treino', FOTOS_ULT = new URLSearchParams(location.search).get('fotos');
if (DE_TREINO) {
  const v = document.createElement('a');
  v.href = '/treinos/aluno.html'; v.textContent = '‹ Voltar ao app de treino';
  v.style.cssText = 'display:block;padding:12px 16px;font:600 14px Inter,system-ui,sans-serif;color:#5cc8ff;text-decoration:none;background:#0b0f15;border-bottom:1px solid #1d2633';
  document.body.prepend(v);
}
import { criaReplay2 } from './replay2.js';
import { criaAnamnese, riscoParq, idadeDe } from './anamnese.js';
import * as nv from './nuvem.js';
import { avaliaOmbro, avaliaPerna, avaliaTornozelo, avaliaWells } from './testes.js';
import { criaReplay } from './replay.js';
import { carregaDetector, processaVideo, avaliaAgachamento } from './analise.js';

const $ = (s) => document.querySelector(s);
const video = $('#v');
const estado = { teste1: null, teste2: null, dor: false, arquivoUrl: null, arquivoUrl2: null };

function vai(id) {
  document.querySelectorAll('.passo').forEach((p) => {
    p.classList.toggle('ativo', p.id === id);
    // vídeo de demonstração escondido não precisa continuar tocando (bateria)
    p.querySelectorAll('video.demo, #tc-demo').forEach((v) => { if (p.id === id) v.play?.().catch(() => {}); else v.pause?.(); });
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
document.querySelectorAll('[data-ir]').forEach((b) => b.addEventListener('click', () => vai(b.dataset.ir)));

// o detector (~10 MB) só começa a baixar quando o aluno abre um teste, não em toda visita
const preCarrega = () => carregaDetector().catch(() => {});

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// cada vídeo escolhido ocupa memória até ser liberado; guardamos um por "vaga" e soltamos o anterior
const urls = {};
function novaUrl(vaga, arquivo) {
  if (urls[vaga]) URL.revokeObjectURL(urls[vaga]);
  return (urls[vaga] = URL.createObjectURL(arquivo));
}
function soltaUrl(vaga) { if (urls[vaga]) { URL.revokeObjectURL(urls[vaga]); delete urls[vaga]; } }

async function carregaVideo(url) {
  video.muted = true; video.playsInline = true;
  if (video.src !== url) {
    video.src = url;
    video.load();
    await Promise.race([
      new Promise((ok, erro) => { video.onloadedmetadata = ok; video.onerror = () => erro(new Error('formato')); }),
      espera(20000).then(() => { throw new Error('O vídeo demorou demais para abrir. Tente um vídeo mais curto (15 a 20 segundos).'); }),
    ]);
  }
  // iPhone só carrega a imagem do vídeo depois de dar play
  if (video.readyState < 2) {
    try { await video.play(); } catch {}
    for (let i = 0; i < 100 && video.readyState < 2; i++) await espera(100);
    video.pause();
  }
  if (!video.videoWidth) throw new Error('formato');
}

async function analisa(arquivo, qual) {
  vai('p-proc');
  $('#proc-erro').textContent = ''; $('#proc-voltar').style.display = 'none';
  $('#barra').style.width = '0%'; $('#proc-pct').textContent = '0%';
  $('#proc-tit').textContent = qual === 2 ? 'Lendo seu reteste…' : 'Lendo seu movimento…';
  const url = novaUrl(qual === 2 ? 'reteste' : 'agachamento', arquivo);
  const etapa = (t) => { $('#proc-txt').textContent = t; };
  try {
    etapa('Preparando a análise… (na primeira vez pode levar até 1 minuto)');
    await carregaDetector();
    etapa('Abrindo seu vídeo…');
    video.classList.add('mostra');
    await carregaVideo(url);
    etapa('Encontrando suas articulações quadro a quadro. Tudo roda no seu celular.');
    const dados = await processaVideo(video, (f) => {
      $('#barra').style.width = `${(f * 100).toFixed(0)}%`;
      $('#proc-pct').textContent = `${(f * 100).toFixed(0)}%`;
    });
    const r = avaliaAgachamento(dados);
    if (r.erro) throw new Error(r.erro);
    video.classList.remove('mostra');
    r.url = url; r.W = dados.W; r.H = dados.H;
    if (qual === 1) { estado.teste1 = r; estado.teste2 = null; soltaUrl('reteste'); vai('p-dor'); }
    else { estado.teste2 = r; laudoSeguro(); }
  } catch (e) {
    video.classList.remove('mostra');
    soltaUrl(qual === 2 ? 'reteste' : 'agachamento');
    $('#proc-erro').textContent = e.message === 'formato'
      ? 'Não consegui abrir esse vídeo. Tente gravar de novo pela câmera do celular.'
      : e.message;
    $('#proc-voltar').style.display = 'flex';
    if (qual === 2) $('#proc-voltar').dataset.ir = 'p-reteste';
  }
}

// limpar o campo permite escolher o MESMO vídeo de novo depois de um erro
$('#arq1').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) analisa(f, 1); });
$('#arq2').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) analisa(f, 2); });
const laudoSeguro = () => mostraLaudo().catch((e) => toast('Não consegui mostrar o replay do vídeo (' + e.message + '). Sua nota foi registrada.', true));
$('#dor-sim').onclick = () => { estado.dor = true; laudoSeguro(); };
$('#dor-nao').onclick = () => { estado.dor = false; estado.teste1.passou ? laudoSeguro() : vai('p-reteste'); };
$('#pular-reteste').onclick = () => laudoSeguro();

function nota() {
  if (estado.dor) return 0;
  if (estado.teste1.passou) return 3;
  if (estado.teste2?.passou) return 2;
  return 1;
}

const TEXTO_NOTA = {
  3: ['Excelente', 'Você fez o agachamento completo com tudo alinhado.'],
  2: ['Bom, com compensação', 'Você só alcançou a posição ideal com o calcanhar apoiado. Seu tornozelo ainda precisa de mobilidade.'],
  1: ['Precisa melhorar', 'O movimento ainda não atingiu a posição ideal. Vamos trabalhar nos pontos abaixo.'],
  0: ['Sentiu dor', 'Como houve dor, esse movimento precisa ser avaliado com calma antes de treinar. Seu professor vai te orientar.'],
};

let replay = null;

async function mostraLaudo() {
  const n = nota();
  const r = estado.teste1;
  $('#nota-n').textContent = n;
  $('#nota-n').className = `n n${n}`;
  $('#nota-tit').textContent = `Nota ${n} · ${TEXTO_NOTA[n][0]}`;
  $('#nota-txt').textContent = TEXTO_NOTA[n][1];

  const reps = r.repeticoes;
  $('#reps').innerHTML = reps.length > 1
    ? reps.map((x) => `<button class="chip ${x.passou ? 'ok' : 'ruim'}" data-rep="${x.n}">${x.passou ? '✓' : '✕'} Repetição ${x.n}</button>`).join('')
    : '';
  $('#reps').querySelectorAll('.chip').forEach((b) => b.onclick = () => { mostraRep(reps.find((x) => x.n == b.dataset.rep)); replay?.vaiPara(reps.find((x) => x.n == b.dataset.rep)); });
  vai('p-laudo');
  mostraRep(r);
  salvaNota('agachamento', n, {
    repeticoes: r.repeticoes.map((x) => ({ n: x.n, passou: x.passou, medidas: x.medidas, crit: Object.fromEntries(Object.entries(x.crit).map(([k, c]) => [k, c.ok])) })),
    dor: estado.dor, reteste: estado.teste2 ? estado.teste2.passou : null,
  }, r.achados);

  await carregaVideo(r.url);
  replay?.para();
  replay = criaReplay({ canvas: $('#cv-replay'), video, r });
  replay.inicia();
}

function mostraRep(rep) {
  $('#reps').querySelectorAll('.chip').forEach((b) => b.classList.toggle('sel', b.dataset.rep == rep.n));
  const m = rep.medidas;
  $('#medidas').innerHTML = `
    <div><b style="color:${rep.crit.tronco.ok ? 'var(--ok)' : 'var(--ruim)'}">${m.angTronco.toFixed(0)}°</b><small>tronco</small></div>
    <div><b style="color:#5cc8ff">${m.angCanela.toFixed(0)}°</b><small>canela</small></div>
    <div><b style="color:${rep.crit.profundidade.ok ? 'var(--ok)' : 'var(--ruim)'}">${Math.abs(m.angCoxaHoriz).toFixed(0)}°</b><small>coxa ${m.angCoxaHoriz >= 0 ? 'abaixo' : 'acima'} da horizontal</small></div>`;

  let achados = [...rep.achados];
  if (estado.teste2) achados.push(estado.teste2.passou
    ? { tipo: 'alerta', titulo: 'Com o calcanhar apoiado, deu certo', texto: 'Quando o calcanhar foi elevado, o movimento melhorou. Isso aponta para falta de mobilidade de tornozelo.' }
    : { tipo: 'ruim', titulo: 'Mesmo com o calcanhar apoiado, não completou', texto: 'O problema vai além do tornozelo: quadril, coluna torácica ou controle de tronco também precisam de atenção.' });
  if (estado.dor) achados.unshift({ tipo: 'ruim', titulo: 'Dor relatada', texto: 'Você relatou dor durante o teste. Não force esse movimento até falar com seu professor.' });
  achados.sort((a, b) => (a.tipo === 'ok') - (b.tipo === 'ok'));
  const cor = { ok: 'var(--ok)', ruim: 'var(--ruim)', alerta: 'var(--alerta)' };
  $('#achados').innerHTML = achados.map((a) => `<div class="achado"><div class="pt" style="background:${cor[a.tipo]}"></div><div><b>${a.titulo}</b><p>${a.texto}</p>${a.musculos ? `<div class="musc">
      <div><b>Possivelmente encurtados:</b> ${a.musculos.encurtados}</div>
      <div><b>Possivelmente fracos:</b> ${a.musculos.fracos}</div>
      <div><b>Atenção para:</b> ${a.musculos.riscos}</div></div>` : ''}</div></div>`).join('');
}

$('#rp-pausa').onclick = () => { if (!replay) return; const p = replay.alterna(); $('#rp-pausa').textContent = p ? '▶ Continuar' : '⏸ Pausar'; };
let lento = true;
$('#rp-vel').onclick = () => { lento = !lento; replay?.velocidade(lento ? 0.6 : 1); $('#rp-vel').textContent = lento ? '🐢 Lento' : '▶ Normal'; };
$('#refazer').onclick = () => { replay?.para(); replay = null; soltaUrl('agachamento'); soltaUrl('reteste'); Object.assign(estado, { teste1: null, teste2: null, dor: false }); vai('p-como'); };

// ---------- salvar imagem do resultado ----------
$('#baixar').onclick = async () => {
  if (!replay || !estado.teste1) return toast('O replay ainda não carregou. Aguarde um instante e tente de novo.', true);
  try { await baixaImagem(); } catch (e) { toast('Não consegui gerar a imagem: ' + e.message, true); }
};
async function baixaImagem() {
  const n = nota(), r = estado.teste1;
  const foto = await replay.foto(r);
  const W = 1080, H = 1920, out = document.createElement('canvas');
  out.width = W; out.height = H;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#0b0f15'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#5cc8ff'; ctx.font = '600 34px Inter, sans-serif'; ctx.fillText('FERRAMENTA DE AVALIAÇÃO', 70, 100);
  ctx.fillStyle = '#eef2f7'; ctx.font = '800 64px Inter, sans-serif'; ctx.fillText('Agachamento profundo', 70, 180);
  const corN = n === 3 ? '#2fe08a' : n === 2 ? '#ffc24d' : '#ff4d5e';
  ctx.fillStyle = corN; ctx.font = '800 54px Inter, sans-serif'; ctx.fillText(`Nota ${n} · ${TEXTO_NOTA[n][0]}`, 70, 260);
  const boxW = 940, boxH = 1500, k = Math.min(boxW / foto.width, boxH / foto.height);
  const fw = foto.width * k, fh = foto.height * k;
  ctx.save(); ctx.beginPath(); ctx.roundRect((W - fw) / 2, 310, fw, fh, 28); ctx.clip();
  ctx.drawImage(foto, (W - fw) / 2, 310, fw, fh); ctx.restore();
  ctx.fillStyle = '#93a0b4'; ctx.font = '400 26px Inter, sans-serif';
  ctx.fillText('Triagem de movimento. Seu professor vai revisar e te orientar.', 70, H - 50);
  const a = document.createElement('a');
  a.download = 'meu-resultado-agachamento.png'; a.href = out.toDataURL('image/png'); a.click();
  replay.inicia();
}

// expõe para testes
window.__estado = estado;

// ================= menu "Avaliação física" + testes 2-5 =================
const TESTES = [
  { id: 'agachamento', regioes: ['Lombar','Quadril esq.','Quadril dir.','Joelho esq.','Joelho dir.','Tornozelo/pé esq.','Tornozelo/pé dir.','Ombro esq.','Ombro dir.'], nome: 'Agachamento profundo', sub: 'tornozelo, quadril, coluna e ombros · de lado' },
  { id: 'ombro', regioes: ['Pescoço','Ombro esq.','Ombro dir.','Cotovelo/punho','Coluna torácica'], nome: 'Mobilidade de ombro', sub: 'mãos nas costas · de costas', avalia: avaliaOmbro,
    desc: 'Mostra a mobilidade dos seus ombros. Uma mão vai por cima e a outra por baixo, tentando se aproximar nas costas.',
    como: ['Fique em pé, de costas para o celular.', 'Abra os braços em cruz, feche as mãos.', 'Leve uma mão por cima do ombro e a outra por baixo, pelas costas, tentando aproximar as duas. Segure 2 segundos.', 'Volte e troque: faça do outro lado. Repita 2 vezes cada lado.'],
    filmar: ['Celular <b>&nbsp;atrás&nbsp;</b> de você, na altura do peito, a uns 2 metros.', 'Corpo inteiro aparecendo, da cabeça aos pés (a altura do corpo é usada para medir a distância entre as mãos).', 'Camiseta justa ou sem camiseta ajuda a ver os braços.'] },
  { id: 'perna', regioes: ['Lombar','Quadril esq.','Quadril dir.','Joelho esq.','Joelho dir.'], nome: 'Elevação da perna estendida', sub: 'posterior de coxa · deitado de lado', avalia: avaliaPerna,
    desc: 'Mostra a flexibilidade do posterior da coxa e o controle do quadril.',
    como: ['Deite de barriga para cima, pernas esticadas, braços ao lado do corpo.', 'Suba uma perna esticada o máximo que conseguir, sem dobrar o joelho. A outra fica no chão.', 'Desça e faça com a outra perna. 2 vezes cada lado.'],
    filmar: ['Celular <b>&nbsp;de lado&nbsp;</b>, no chão ou numa cadeira baixa, a uns 2,5 metros.', 'Corpo inteiro aparecendo, da cabeça aos pés.'] },
  { id: 'tornozelo', regioes: ['Joelho esq.','Joelho dir.','Tornozelo/pé esq.','Tornozelo/pé dir.','Quadril esq.','Quadril dir.'], nome: 'Mobilidade de tornozelo', sub: 'tornozelo e quadril · ajoelhado de lado', avalia: avaliaTornozelo,
    desc: 'Mostra quanto o seu tornozelo dobra e se o quadril de trás alonga bem.',
    como: ['Fique ajoelhado: um joelho no chão e o outro pé à frente.', 'Leve o joelho da frente o máximo que puder para frente, <b>&nbsp;sem tirar o calcanhar do chão</b>. Tronco reto.', 'Segure 2 segundos, volte. Faça 3 vezes e troque de perna.'],
    filmar: ['Celular <b>&nbsp;de lado&nbsp;</b>, na altura do joelho, a uns 2 metros.', 'Corpo inteiro aparecendo, principalmente o pé da frente.'] },
  { id: 'wells', regioes: ['Lombar','Quadril esq.','Quadril dir.','Joelho esq.','Joelho dir.'], nome: 'Sentar e alcançar', sub: 'flexibilidade · sentado de lado', avalia: avaliaWells,
    desc: 'Mede até onde você alcança com as mãos, sentado com as pernas esticadas (como no banco de Wells).',
    como: ['Sente no chão com as pernas esticadas e os pés juntos, pontas para cima.', 'Uma mão sobre a outra, leve as mãos para frente o máximo que puder, sem dobrar os joelhos.', 'Segure 2 segundos e volte. Faça 3 vezes.'],
    filmar: ['Celular <b>&nbsp;de lado&nbsp;</b>, na altura do chão, a uns 2 metros.', 'Corpo inteiro aparecendo, da cabeça aos pés.', 'Sua altura e seu sexo (da anamnese) são usados para medir em centímetros e comparar com a tabela certa.'] },
];
let bloqueio = null;
const PREF = nv.token ? nv.token + ':' : '';
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(PREF + k)) ?? d; } catch { return d; } };
const grava = (k, v) => { try { localStorage.setItem(PREF + k, JSON.stringify(v)); } catch {} };
function toast(txt, erro) {
  const t = document.createElement('div'); t.className = 'toast' + (erro ? ' erro' : ''); t.textContent = txt; t.setAttribute('role', erro ? 'alert' : 'status');
  document.body.append(t); setTimeout(() => t.remove(), erro ? 6000 : 2500);
}
async function naNuvem(fn, ok) {
  if (!nv.token) return;
  try { await fn(); if (ok) toast(ok); }
  catch (e) { toast('Não consegui enviar ao professor: ' + e.message + '. Verifique a internet e tente de novo.', true); }
}

// ---------- fila de envio: nada se perde se a internet cair ----------
// Cada item fica guardado no aparelho até o servidor confirmar. Itens com a mesma chave se substituem (vale o mais recente).
const ENVIO = {
  resultado: (a) => nv.salvaResultado(...a),
  anamnese: (a) => nv.salvaAnamnese(...a),
  aerobico: (a) => nv.salvaAerobico(...a),
};
const fila = () => ler('fa-fila', []);
let enviando = false, novaTentativa = null, avisouFalha = false;
function enfileira(chave, tipo, args, aviso) {
  if (!nv.token) return;
  grava('fa-fila', [...fila().filter((x) => x.chave !== chave), { chave, tipo, args, aviso }]);
  enviaFila();
}
async function enviaFila() {
  if (!nv.token || enviando || bloqueio) return;
  enviando = true; clearTimeout(novaTentativa);
  let falhou = null; const avisos = new Set();
  try {
    for (let item = fila()[0]; item; item = fila()[0]) {
      try { await ENVIO[item.tipo](item.args); }
      catch (e) { falhou = e; break; }
      // remove só o que foi enviado (se o item foi trocado por um mais novo nesse meio tempo, o novo fica)
      grava('fa-fila', fila().filter((x) => !(x.chave === item.chave && JSON.stringify(x.args) === JSON.stringify(item.args))));
      if (item.aviso) avisos.add(item.aviso);
    }
  } finally { enviando = false; }
  if (falhou) {
    if (!avisouFalha) toast('Sem internet agora. Seus resultados ficaram guardados neste celular e serão enviados sozinhos quando a conexão voltar.', true);
    avisouFalha = true;
    novaTentativa = setTimeout(enviaFila, 20000);
  } else {
    if (avisouFalha) toast('Conexão de volta: tudo enviado ao professor ✓');
    else avisos.forEach((a) => toast(a));
    avisouFalha = false;
  }
  montaMenu();
}
addEventListener('online', () => enviaFila());

function salvaNota(id, n, medidas, achados) {
  const ns = ler('fa-notas', {}); ns[id] = n; grava('fa-notas', ns); montaMenu();
  enfileira('resultado:' + id, 'resultado', [id, n, medidas, achados], 'Resultado enviado ao professor ✓');
}

function perfil() {
  return { sexo: $('#pf-sexo').value, idade: +$('#pf-idade').value || null, altura: +$('#pf-altura').value || null };
}
const pf0 = ler('fa-perfil', {});
if (pf0.sexo) $('#pf-sexo').value = pf0.sexo;
if (pf0.idade) $('#pf-idade').value = pf0.idade;
if (pf0.altura) $('#pf-altura').value = pf0.altura;
['#pf-sexo', '#pf-idade', '#pf-altura'].forEach((s) => $(s).addEventListener('change', () => grava('fa-perfil', perfil())));

function montaMenu() {
  const ns = ler('fa-notas', {});
  const an = ler('fa-anamnese', {});
  const risco = riscoParq(an);
  $('#menu').innerHTML = `<button class="item" data-t="anamnese"><div class="num">📋</div><div><b>Anamnese</b><small>saúde, dores, rotina e objetivo · comece aqui</small></div>
      <span class="st ${an.concluida ? 'n3' : ''}">${an.concluida ? 'Feita' : 'Fazer'}</span></button>` + (DE_TREINO && FOTOS_ULT != null ? (() => {
        const d = FOTOS_ULT !== '0' ? Math.round((Date.now() - new Date(FOTOS_ULT + 'T12:00')) / 864e5) : null, vence = d == null || d >= 30;
        return `<button class="item" data-fotos><div class="num">📸</div><div><b>Fotos de progresso</b><small>frente, lado e costas · uma vez por mês</small></div>
      <span class="st ${vence ? '' : 'n3'}">${vence ? 'Fazer' : FOTOS_ULT.slice(8, 10) + '/' + FOTOS_ULT.slice(5, 7)}</span></button>`; })() : '') + TESTES.map((t, i) => {
    const n = ns[t.id];
    return `<button class="item" data-t="${t.id}"><div class="num">${i + 1}</div><div><b>${t.nome}</b><small>${t.sub}</small></div>
      <span class="st ${n != null ? 'n' + n : ''}">${n != null ? 'Nota ' + n : 'Fazer'}</span></button>`;
  }).join('') + (() => { const a = ler('fa-aerobico', null);
    return `<button class="item ${risco ? 'trava' : ''}" data-t="aerobico"><div class="num">❤</div><div><b>Avaliação aeróbica</b><small>${risco ? 'precisa de liberação médica' : 'opcional · esteira, só números'}</small></div>
      <span class="st ${a ? 'n3' : ''}">${risco ? '🔒' : a ? String(a.vmax).replace('.', ',') + ' km/h' : 'Opcional'}</span></button>`; })();
  $('#menu').querySelectorAll('.item[data-t]').forEach((b) => b.onclick = () => abreTeste(b.dataset.t));
  const bf = $('#menu').querySelector('[data-fotos]'); if (bf) bf.onclick = () => { location.href = '/treinos/aluno.html#/fotos/aval'; };
  const completo = an.concluida && TESTES.every((t) => ns[t.id] != null);
  const pend = fila().length;
  $('#envio').innerHTML = nv.token && !bloqueio
    ? (pend ? `<p class="aviso" style="text-align:center">${pend} resultado(s) guardado(s) neste celular esperando internet para ir ao professor.</p><button class="btn sec" id="reenviar">Tentar enviar agora</button>`
      : completo ? '<button class="btn pri" id="enviar" style="background:var(--ok)">Concluir e enviar ao professor</button>'
      : `<p class="aviso" style="text-align:center">Faltam ${(an.concluida ? 0 : 1) + TESTES.filter((t) => ns[t.id] == null).length} etapa(s) para concluir. A avaliação aeróbica é opcional.</p>`)
    : '';
  if ($('#reenviar')) $('#reenviar').onclick = () => { avisouFalha = false; enviaFila(); };
  const be = $('#enviar');
  if (be) be.onclick = () => { if (be.disabled) return; be.disabled = true; naNuvem(async () => {
    try { await nv.conclui(); } catch (e) { be.disabled = false; throw e; }
    // privacidade: depois de enviada, a anamnese completa não precisa mais ficar guardada neste aparelho
    grava('fa-anamnese', { concluida: ler('fa-anamnese', {}).concluida || true });
    bloqueio = 'Sua avaliação foi enviada ao professor. Ele vai revisar e te mandar as orientações.';
    montaMenu(); montaBanner({ enviada: true });
  }, 'Avaliação enviada ao professor ✓'); };
}
montaMenu();

let testeAtual = null;

function abreTeste(id) {
  if (bloqueio) { toast(bloqueio); return; }
  if (id !== 'anamnese' && id !== 'aerobico') preCarrega();
  if (id === 'wells') {
    const an = ler('fa-anamnese', {});
    if (!an.sexo || !an.nasc || !an.altura) { toast('Antes deste teste, preencha na anamnese seu sexo, data de nascimento e altura: eles definem a medida e a tabela de referência.', true); return abreAnamnese(); }
  }
  if (id === 'agachamento') { const d = document.querySelector('#p-capa .ag-dor') || Object.assign(document.createElement('div'), { className: 'ag-dor' }); d.innerHTML = dorAviso(TESTES[0]); document.querySelector('#p-capa h1').after(d); return vai('p-capa'); }
  if (id === 'aerobico') return abreAerobico();
  if (id === 'anamnese') return abreAnamnese();
  const t = TESTES.find((x) => x.id === id), i = TESTES.indexOf(t);
  testeAtual = t;
  $('#tc-tag').textContent = `Teste ${i + 1} de 5`;
  $('#tc-tit').textContent = t.nome;
  $('#tc-desc').textContent = t.desc;
  $('#tc-demo').src = `demos/${t.id}.mp4?v=20261217a`;
  $('#tc-dor').innerHTML = dorAviso(t);
  $('#tc-como').innerHTML = t.como.map((x, k) => `<li><i>${k + 1}</i><span>${x}</span></li>`).join('');
  $('#tc-filmar').innerHTML = t.filmar.map((x) => `<li><i>📱</i><span>${x}</span></li>`).join('');
  vai('p-t-capa');
}

const TXT_NOTA = { 3: 'Excelente', 2: 'Bom, com limitações', 1: 'Precisa melhorar', 0: 'Sentiu dor' };
const RESUMO = { 3: 'Dentro do ideal nos dois lados.', 2: 'Está perto do ideal. Dá para melhorar com exercícios específicos.', 1: 'Ainda longe do ideal. Vamos trabalhar nos pontos abaixo.' };
let replay2 = null;

async function analisaTeste(arquivo) {
  const t = testeAtual;
  vai('p-proc');
  $('#proc-erro').textContent = ''; $('#proc-voltar').style.display = 'none'; $('#proc-voltar').dataset.ir = 'p-t-capa';
  $('#barra').style.width = '0%'; $('#proc-pct').textContent = '0%';
  $('#proc-tit').textContent = `Lendo seu teste: ${t.nome}`;
  const url = novaUrl('teste', arquivo);
  const etapa = (x) => { $('#proc-txt').textContent = x; };
  let r;
  try {
    etapa('Preparando a análise… (na primeira vez pode levar até 1 minuto)');
    await carregaDetector();
    etapa('Abrindo seu vídeo…');
    video.classList.add('mostra');
    await carregaVideo(url);
    etapa('Encontrando suas articulações quadro a quadro. Tudo roda no seu celular.');
    const dados = await processaVideo(video, (f) => { $('#barra').style.width = `${(f * 100).toFixed(0)}%`; $('#proc-pct').textContent = `${(f * 100).toFixed(0)}%`; });
    r = t.avalia(dados, perfil());
    if (r.erro) throw new Error(r.erro);
    video.classList.remove('mostra');
    r.W = dados.W; r.H = dados.H; r.url = url;
  } catch (e) {
    video.classList.remove('mostra');
    soltaUrl('teste');
    $('#proc-erro').textContent = e.message === 'formato' ? 'Não consegui abrir esse vídeo. Tente gravar de novo pela câmera do celular.' : e.message;
    $('#proc-voltar').style.display = 'flex';
    return;
  }
  // a nota já foi calculada: um erro daqui para frente é só no replay e aparece como aviso
  try { await mostraLaudoTeste(t, r); }
  catch (e) {
    toast('Não consegui mostrar o replay do vídeo (' + e.message + '). Sua nota foi registrada.', true);
  }
}
$('#arq-t').addEventListener('change', (e) => { if (e.target.files[0]) analisaTeste(e.target.files[0]); e.target.value = ''; });

async function mostraLaudoTeste(t, r) {
  const n = r.nota;
  $('#tl-tag').textContent = `Resultado · ${t.nome}`;
  $('#tl-n').textContent = n; $('#tl-n').className = `n n${n}`;
  $('#tl-tit').textContent = `Nota ${n} · ${TXT_NOTA[n]}`;
  $('#tl-txt').textContent = RESUMO[n];
  $('#tl-med').innerHTML = r.medidas.slice(0, 3).map((m) => `<div><b style="color:${m.cor}">${m.valor}</b><small>${m.rotulo}</small></div>`).join('');
  $('#tl-leg').innerHTML = r.legenda.map(([c, x]) => `<span style="--c:${c}">${x}</span>`).join('');
  $('#tl-reps').innerHTML = r.momentos.length > 1 ? r.momentos.map((m) => `<button class="chip ${m.passou ? 'ok' : 'ruim'}" data-m="${m.n}">${m.passou ? '✓' : '✕'} ${m.lado === 'E' ? 'Esq.' : 'Dir.'} ${m.n}</button>`).join('') : '';
  $('#tl-reps').querySelectorAll('.chip').forEach((b) => b.onclick = () => replay2?.vaiPara(r.momentos.find((m) => m.n == b.dataset.m)));
  const dr = dorNoTeste(t);
  if (dr.length) r.achados.unshift({ tipo: 'ruim', titulo: 'Dor relatada na anamnese', texto: `Você marcou dor em: ${dr.join(', ')}. Considere esse resultado com cautela e fale com seu professor antes de forçar o movimento.` });
  const achados = [...r.achados].sort((a, b) => (a.tipo === 'ok') - (b.tipo === 'ok'));
  const cor = { ok: 'var(--ok)', ruim: 'var(--ruim)', alerta: 'var(--alerta)' };
  $('#tl-achados').innerHTML = achados.map((a) => `<div class="achado"><div class="pt" style="background:${cor[a.tipo]}"></div><div><b>${a.titulo}</b><p>${a.texto}</p>${a.musculos ? `<div class="musc">
      <div><b>Possivelmente encurtados:</b> ${a.musculos.encurtados}</div>
      <div><b>Possivelmente fracos:</b> ${a.musculos.fracos}</div>
      <div><b>Atenção para:</b> ${a.musculos.riscos}</div></div>` : ''}</div></div>`).join('');
  salvaNota(t.id, n, {
    lista: r.medidas.map(({ rotulo, valor }) => ({ rotulo, valor })),
    momentos: r.momentos.map(({ lado, nota, titulo, itens }) => ({ lado, nota, titulo, itens })),
  }, achados);
  vai('p-t-laudo');
  await carregaVideo(r.url);
  replay2?.para();
  replay2 = criaReplay2({ canvas: $('#cv-t'), video, r });
  replay2.inicia();
}
$('#tl-pausa').onclick = () => { if (!replay2) return; const p = replay2.alterna(); $('#tl-pausa').textContent = p ? '▶ Continuar' : '⏸ Pausar'; };
let lento2 = true;
$('#tl-vel').onclick = () => { lento2 = !lento2; replay2?.velocidade(lento2 ? 0.8 : 1); $('#tl-vel').textContent = lento2 ? '🐢 Lento' : '▶ Normal'; };
$('#tl-refazer').onclick = () => { replay2?.para(); replay2 = null; soltaUrl('teste'); vai('p-t-capa'); };
// ao voltar ao menu, para os replays
document.querySelectorAll('[data-ir="p-menu"]').forEach((b) => b.addEventListener('click', () => { replay2?.para(); replay?.para(); }));


// ================= anamnese =================
function sincronizaPerfil(an) {
  if (an.sexo) $('#pf-sexo').value = an.sexo === 'Feminino' ? 'F' : 'M';
  const id = idadeDe(an.nasc); if (id) $('#pf-idade').value = id;
  if (an.altura) $('#pf-altura').value = an.altura;
  grava('fa-perfil', perfil());
}
sincronizaPerfil(ler('fa-anamnese', {}));
function abreAnamnese() {
  criaAnamnese($('#anam'), {
    inicial: ler('fa-anamnese', {}),
    aoSalvar: (r, fotos) => {
      grava('fa-anamnese', r); sincronizaPerfil(r);
      if (fotos?.length) naNuvem(async () => { const n = await nv.enviaFotos([...fotos]); }, 'Fotos enviadas ao professor ✓');
      else enfileira('anamnese', 'anamnese', [r], r.concluida ? 'Anamnese enviada ao professor ✓' : null);
    },
    aoSair: () => { montaMenu(); vai('p-menu'); },
  });
  vai('p-anam');
}
function dorNoTeste(t) {
  const d = ler('fa-anamnese', {}).dor || [];
  return (t.regioes || []).filter((x) => d.includes(x));
}
function dorAviso(t) {
  const dr = dorNoTeste(t);
  return dr.length ? `<div class="alerta-box">⚠️ Você marcou dor em: <b>${dr.join(', ')}</b>. Faça o teste com cuidado e <b>pare se a dor aumentar</b>.</div>` : '';
}

// ================= avaliação aeróbica (esteira, crescente 6 km/h +1 a cada 2 min) =================
function abreAerobico() {
  const an = ler('fa-anamnese', {}), risco = riscoParq(an);
  $('#aer-trava').innerHTML = risco ? '<div class="alerta-box">🔒 Pela sua anamnese (PAR-Q+), este teste precisa de <b>liberação médica</b> antes de ser feito. Fale com seu professor.</div>' : '';
  document.querySelectorAll('#p-aer .card').forEach((e) => e.style.display = risco ? 'none' : '');
  const a = ler('fa-aerobico', null);
  $('#aer-ini').value = String(a?.vini || 6);
  opcoesFinal();
  $('#aer-vel').value = a?.vfinal || 10;
  $('#aer-seg').value = String(a?.seg ?? 120);
  montaEtapas(a?.pse || {}, a?.fc || {});
  $('#aer-res').innerHTML = '';
  if (a && !risco) mostraAerobico(a);
  vai('p-aer');
}
function opcoesFinal() {
  const ini = +$('#aer-ini').value, atual = +$('#aer-vel').value || 10;
  $('#aer-vel').innerHTML = Array.from({ length: 25 - ini }, (_, i) => i + ini).map((v) => `<option value="${v}">${v} km/h</option>`).join('');
  $('#aer-vel').value = Math.max(ini, Math.min(24, atual));
}
$('#aer-ini').addEventListener('change', () => { const { pse } = leEtapas(); opcoesFinal(); montaEtapas(pse, {}); });
function leEtapas() {
  const pse = {}, fc = {};
  $('#aer-etapas').querySelectorAll('input[data-p]').forEach((i) => { if (i.value !== '') pse[i.dataset.p] = Math.max(0, Math.min(10, +i.value)); });
  $('#aer-etapas').querySelectorAll('input[data-f]').forEach((i) => { if (i.value !== '') fc[i.dataset.f] = +i.value; });
  return { pse, fc };
}
function montaEtapas(pse) {
  const ini = +$('#aer-ini').value, vf = +$('#aer-vel').value;
  $('#aer-etapas').style.gridTemplateColumns = 'repeat(4,1fr)';
  $('#aer-etapas').innerHTML = Array.from({ length: vf - ini + 1 }, (_, i) => i + ini).map((v) =>
    `<label>${v} km/h<input type="number" inputmode="numeric" min="0" max="10" data-p="${v}" value="${pse[v] ?? ''}" placeholder="0-10"></label>`).join('');
}
$('#aer-vel').addEventListener('change', () => { const { pse, fc } = leEtapas(); montaEtapas(pse, fc); });
// VO2 estimado (ACSM): caminhada até 7 km/h, corrida acima
function vo2Estimado(kmh) {
  const mmin = (kmh * 1000) / 60;
  return kmh <= 7 ? 3.5 + 0.1 * mmin : 3.5 + 0.2 * mmin;
}
const fmt = (x) => (Math.round(x * 2) / 2).toString().replace('.', ',');
$('#aer-calc').onclick = () => {
  const vfinal = +$('#aer-vel').value, seg = +$('#aer-seg').value;
  const { pse, fc } = leEtapas();
  // velocidade máxima: última etapa completa + fração da etapa final (Kuipers)
  const vini = +$('#aer-ini').value;
  const vmax = Math.round((seg >= 120 ? vfinal : Math.max(vini, vfinal - 1 + seg / 120)) * 10) / 10;
  const a = { vini, vfinal, seg, vmax, pse, fc, data: new Date().toLocaleDateString('sv-SE') };
  grava('fa-aerobico', a); montaMenu(); mostraAerobico(a);
  enfileira('aerobico', 'aerobico', [a], 'Resultado enviado ao professor ✓');
};
// batimentos numa velocidade, interpolando as etapas registradas
function fcEm(fc, v) {
  const pts = Object.entries(fc).map(([k, b]) => [+k, b]).sort((x, y) => x[0] - y[0]);
  if (pts.length < 2) return null;
  let i = pts.findIndex((p) => p[0] >= v);
  if (i <= 0) i = v <= pts[0][0] ? 1 : pts.length - 1;
  const [v0, b0] = pts[i - 1], [v1, b1] = pts[i];
  const maxB = Math.max(...pts.map((p) => p[1]));
  return Math.min(maxB, Math.round(b0 + ((b1 - b0) * (v - v0)) / (v1 - v0)));
}
function mostraAerobico(a) {
  const v = a.vmax;
  // % da velocidade no VO2 máx. (ex.: 15 km/h → Z5 16-17, Z4 14,5-15, Z3 13-14, Z2 11-12)
  const Z = [
    ['Zona 5', 'Acima do VO2 máximo · tiros curtos', 1.05, 1.15, '#ff4d5e'],
    ['Zona 4', 'VO2 máximo · intervalados', 0.96, 1.02, '#ff8a3d'],
    ['Zona 3', 'Limiar (RCT) · ritmo forte e sustentado', 0.86, 0.93, '#ffc24d'],
    ['Zona 2', 'Aeróbico moderado · base de resistência', 0.72, 0.82, '#2fe08a'],
    ['Zona 1', 'Leve · aquecimento e recuperação', 0, 0.72, '#5cc8ff'],
  ];
  const vo2 = vo2Estimado(v);
  const etapas = Object.keys({ ...a.pse, ...(a.fc || {}) }).map(Number).sort((x, y) => x - y);
  const temFc = Object.keys(a.fc || {}).length >= 2;
  const faixa = (lo, hi) => (lo === 0 ? `até ${fmt(v * hi)} km/h` : `${fmt(v * lo)} a ${fmt(v * hi)} km/h`);
  const bpm = (lo, hi) => {
    if (!temFc) return '';
    const b1 = fcEm(a.fc, Math.max(4, v * lo)), b2 = fcEm(a.fc, v * hi);
    return b1 && b2 ? `<small style="display:block;text-align:right;color:var(--sub)">${lo === 0 ? 'até ' + b2 : b1 + ' a ' + b2} bpm</small>` : '';
  };
  $('#aer-res').innerHTML = `<div class="card">
    <div class="med" style="margin-top:0">
      <div><b style="color:var(--acento)">${String(v).replace('.', ',')}</b><small>km/h no VO2 máx.</small></div>
      <div><b style="color:var(--acento)">${Math.round(vo2)}</b><small>VO2 estimado (ml/kg/min)</small></div>
      <div><b style="color:var(--acento)">${a.data.split('-').reverse().join('/')}</b><small>data do teste</small></div>
    </div>
    <h2 style="font-size:16px;margin:16px 0 4px">Suas zonas de treino</h2>
    ${Z.map(([n, d, lo, hi, c]) => `<div class="zona" style="--c:${c}"><div><b>${n}</b><small>${d}</small></div><span class="v">${faixa(lo, hi)}${bpm(lo, hi)}</span></div>`).join('')}
    ${etapas.length ? `<h2 style="font-size:16px;margin:16px 0 4px">Suas etapas</h2><div class="legenda">${etapas.map((k) => { const p = a.pse[k]; return `<span style="--c:${p >= 9 ? '#ff4d5e' : p >= 7 ? '#ffc24d' : '#2fe08a'}">${k} km/h: ${p ?? '–'}/10${a.fc?.[k] ? ' · ' + a.fc[k] + ' bpm' : ''}</span>`; }).join('')}</div>` : ''}
    <p class="aviso">VO2 estimado pela velocidade final (fórmula do ACSM). Zonas em % da velocidade do VO2 máximo${temFc ? ' e batimentos pelas etapas registradas' : ''}. Seu professor vai revisar e ajustar se precisar.</p>
  </div>`;
}
if (location.hash === '#aerobico') abreAerobico();

// ================= aluno pelo link (?a=token) =================
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
let ultimaInfo = null;
function montaBanner(extra = {}) {
  const info = ultimaInfo; if (!info) return;
  const ult = info.avaliacoes[info.avaliacoes.length - 1];
  const reco = info.avaliacoes.slice().reverse().find((v) => v.recomendacoes)?.recomendacoes;
  let txt = '';
  if (extra.enviada || bloqueio) txt = `Avaliação ${ult?.numero || ''} enviada ✓. Próxima reavaliação a partir de <b>${dataBR(ult?.reavaliar_em)}</b>.`;
  else if (extra.reavaliacao) txt = 'Chegou a hora da sua <b>reavaliação</b>! Refaça a anamnese e os testes para comparar sua evolução.';
  else txt = 'Faça a anamnese e os 5 testes. Seus resultados vão direto para o seu professor.';
  const nome1 = String(info.nome || '').split(' ')[0].replace(/[<>&"']/g, '');
  $('#aluno-banner').innerHTML = `<div class="ola"><b>Olá, ${nome1}!</b><p>${txt}</p>
    ${reco ? `<div style="margin-top:10px"><b style="font-size:14px">Recomendações do seu professor</b><div class="reco">${reco.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</div></div>` : ''}</div>`;
}
(async () => {
  if (!nv.token) return;
  try {
    const info = await nv.carrega();
    if (!info) { $('#aluno-banner').innerHTML = '<div class="alerta-box">Este link não é válido ou foi desativado. Peça um novo link ao seu professor.</div>'; bloqueio = 'Link inválido. Peça um novo link ao seu professor.'; montaMenu(); return; }
    ultimaInfo = info;
    const avs = info.avaliacoes, em = avs.slice().reverse().find((v) => v.status === 'em_andamento'), ult = avs[avs.length - 1];
    const hoje = new Date().toLocaleDateString('sv-SE');
    const notasDe = (v) => Object.fromEntries((v?.resultados || []).map((x) => [x.teste, x.nota]));
    const anterior = avs.slice().reverse().find((v) => v.anamnese);
    const anamBase = (v) => { const a = { ...(v?.anamnese || {}) }; delete a.concluida; return a; };
    let extra = {};
    if (em) {
      nv.defineAvaliacao(em.id);
      grava('fa-notas', notasDe(em));
      grava('fa-anamnese', em.anamnese || anamBase(anterior) || {});
      if (em.aerobico) grava('fa-aerobico', em.aerobico); else localStorage.removeItem(PREF + 'fa-aerobico');
      extra.reavaliacao = em.numero > 1;
    } else if (ult && ult.reavaliar_em > hoje) {
      bloqueio = `Sua avaliação já foi enviada. A reavaliação abre em ${dataBR(ult.reavaliar_em)}.`;
      grava('fa-notas', notasDe(ult)); grava('fa-anamnese', { concluida: ult.anamnese?.concluida || true });
      if (ult.aerobico) grava('fa-aerobico', ult.aerobico);
    } else if (ult) {
      grava('fa-notas', {}); grava('fa-anamnese', anamBase(anterior)); localStorage.removeItem(PREF + 'fa-aerobico');
      extra.reavaliacao = true;
    } else {
      const a = ler('fa-anamnese', {});
      grava('fa-anamnese', { nome: info.nome, whats: info.whatsapp || '', sexo: info.sexo === 'F' ? 'Feminino' : info.sexo === 'M' ? 'Masculino' : undefined, nasc: info.data_nascimento || undefined, altura: info.altura_cm || undefined, ...a });
    }
    if (bloqueio) grava('fa-fila', []); // avaliação já enviada: nada a reenviar
    // o que ficou guardado sem internet prevalece sobre o que veio do servidor
    for (const it of fila()) {
      if (it.tipo === 'resultado') { const ns = ler('fa-notas', {}); ns[it.args[0]] = it.args[1]; grava('fa-notas', ns); }
      else if (it.tipo === 'anamnese') grava('fa-anamnese', it.args[0]);
      else if (it.tipo === 'aerobico') grava('fa-aerobico', it.args[0]);
    }
    sincronizaPerfil(ler('fa-anamnese', {}));
    montaBanner(extra); montaMenu();
    enviaFila();
  } catch (e) {
    enviaFila();
    $('#aluno-banner').innerHTML = `<div class="alerta-box">Sem conexão com o servidor (${String(e.message).replace(/[<>&]/g, '')}). Você pode fazer os testes, mas confira a internet para enviar ao professor.</div>`;
  }
})();
