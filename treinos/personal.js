import { brand, icon } from '../shared/ui.js';
import { dashboard, directory } from '../modules/coach/dashboard.js';
// Área do personal: alunos, rotinas, treinos, biblioteca de treinos e de exercícios
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
import { APP_NOME } from './app-config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const hoje = () => new Date().toLocaleDateString('sv-SE');
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const main = $('#main');
const GRUPOS = ['Peito', 'Costas', 'Trapézio', 'Ombros', 'Bíceps', 'Tríceps', 'Antebraço', 'Abdômen', 'Pernas', 'Posteriores', 'Glúteos', 'Panturrilhas', 'Coluna', 'Quadril', 'Tornozelo', 'Aeróbico', 'Corpo inteiro'];
const CATEGORIAS = ['Musculação', 'Aeróbico', 'Funcional', 'Alongamento', 'Mobilidade', 'Em casa', 'Elástico', 'MAT Pilates', 'Laboral'];
const SEL_ITEM = '*, exercicios(id,nome,grupo_muscular,video_url,categoria)';
let sessao = null;
document.title = APP_NOME + ' · Personal';
$('#app-nome').innerHTML = brand + esc(APP_NOME);
const queueState = { term: '', filter: 'all' };
const listState = { term: '', tab: 'ativos' };
let returnTo = null;
function rememberList(view, list) { returnTo = { view, list, y: window.scrollY }; }
function restoreList(view) {
  if (returnTo?.view !== view) return;
  const y = returnTo.y;
  returnTo = null;
  requestAnimationFrame(() => scrollTo(0, y));
}

// ---------------- utilidades ----------------
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role','status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2800); }
function salvo() { const s = $('#salvo'); s.classList.add('on'); clearTimeout(salvo.t); salvo.t = setTimeout(() => s.classList.remove('on'), 1300); }
async function q(p) { const { data, error } = await p; if (error) { toast('Erro: ' + error.message); throw error; } return data; }
function modal(html, cls = '') {
  const f = document.createElement('div'); f.className = 'fundo';
  f.innerHTML = `<div class="modal ${cls}">${html}</div>`;
  f.addEventListener('mousedown', (e) => { if (e.target === f) f.remove(); });
  document.body.append(f); return f;
}
function confirma(msg, ok = 'Excluir') {
  return new Promise((res) => {
    const m = modal(`<p class="pergunta">${esc(msg)}</p><div class="acoes"><button class="btn sec" data-n>Cancelar</button><button class="btn perigo" data-s>${esc(ok)}</button></div>`);
    $('[data-n]', m).onclick = () => { m.remove(); res(false); };
    $('[data-s]', m).onclick = () => { m.remove(); res(true); };
  });
}
function pergunta(titulo, valor = '') {
  return new Promise((res) => {
    const m = modal(`<h2>${esc(titulo)}</h2><input id="pv" value="${esc(valor)}" style="margin-top:12px"><div class="acoes"><button class="btn sec" data-n>Cancelar</button><button class="btn pri" data-s>Salvar</button></div>`);
    const ok = () => { const v = $('#pv', m).value.trim(); m.remove(); res(v || null); };
    $('[data-n]', m).onclick = () => { m.remove(); res(null); };
    $('[data-s]', m).onclick = ok;
    $('#pv', m).onkeydown = (e) => e.key === 'Enter' && ok();
    setTimeout(() => $('#pv', m).select(), 30);
  });
}
const ytId = (u) => { const m = String(u || '').match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : null; };
const ehImagem = (u) => /\.(jpe?g|png|gif|webp)(\?|#|$)/i.test(String(u || ''));
const temMidia = (u) => !!(ytId(u) || ehImagem(u) || /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(String(u || '')));
const thumb = (u) => { if (ehImagem(u)) return `<img class="thumb" src="${esc(u)}" alt="" loading="lazy">`; if (/\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(String(u || ''))) return `<video class="thumb" src="${esc(u)}#t=1" preload="metadata" muted playsinline controls></video>`; const id = ytId(u); return id ? `<img class="thumb" src="https://img.youtube.com/vi/${id}/mqdefault.jpg" alt="Ver vídeo" data-video="${id}">` : '<div class="thumb vazio">sem vídeo</div>'; };
document.addEventListener('click', (e) => {
  const v = e.target.closest('[data-video]'); if (!v) return;
  e.preventDefault(); e.stopPropagation();
  modal(`<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${v.dataset.video}?autoplay=1&rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe></div>`, 'largo');
}, true);
// número de séries: "3x12", "3x 8-12", "2x 5 rep / 5 rep" = 3/3/2; "12-10-8" = 3; "15" = 1
function nSeries(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d+)\s*x/i); if (m) return +m[1];
  if (/^\d+(\s*-\s*\d+)+$/.test(s)) return s.split('-').length;
  return /^\d+/.test(s) ? 1 : 0;
}
// séries em linhas: [{reps, carga, intervalo}] · treinos antigos (texto "3x 12-10-8") viram linhas na hora
function metas(s, n) {
  s = String(s || '').trim();
  const resto = s.replace(/^\d+\s*x\s*/i, ''), nums = resto.match(/\d+/g) || [];
  if (!nums.length || !n) return Array(n).fill('');
  if (!/x/i.test(s) && /^\d+(\s*-\s*\d+)+$/.test(s)) return nums;
  if (nums.length === n) return nums;
  if (nums.length === 2 && /-|\ba\b/.test(resto)) return Array(n).fill(nums[0] + '-' + nums[1]);
  return Array(n).fill(nums[0]);
}
function linhasDe(it) {
  if (Array.isArray(it.linhas) && it.linhas.length) return it.linhas;
  const n = nSeries(it.series) || 3, m = metas(it.series, n);
  return [...Array(n)].map((_, i) => ({ reps: m[i] || '', carga: it.carga || '', intervalo: it.intervalo || '' }));
}
const repsTxt = (r) => (/^\d+(\s*-\s*\d+)?$/.test(String(r || '').trim()) ? String(r).trim() + ' reps' : String(r || '').trim());
function resumoSeries(l) { // "3x 12-10-8" para o resumo e compatibilidade
  const r = l.map((x) => String(x.reps || '').trim()), num = r.every((x) => /^\d+$/.test(x));
  return l.length + 'x' + (num ? ' ' + ([...new Set(r)].length === 1 ? r[0] : r.join('-')) : '');
}
// campos com data-c salvam sozinhos ao sair do campo
function autoSalva(tab, id, raiz = main) {
  $$('[data-c]', raiz).forEach((el) => el.addEventListener('change', async () => {
    const v = el.type === 'checkbox' ? el.checked : (el.value.trim() || null);
    if (el.dataset.c === 'nome' && !v) { toast('O nome não pode ficar vazio.'); return; }
    await q(sb.from(tab).update({ [el.dataset.c]: v }).eq('id', id)); salvo();
  }));
}
async function reordena(tab, lista) {
  await Promise.all(lista.map((x, i) => (x.ordem === i ? null : sb.from(tab).update({ ordem: i }).eq('id', x.id).then((r) => { if (r.error) throw r.error; x.ordem = i; }))));
}

// ---------------- sessão e rotas ----------------
function telaLogin() {
  $('#menu').classList.add('oculto'); $('#sair').classList.add('oculto');
  main.innerHTML = `<form class="card login" id="lg-f" autocomplete="on"><h1>${esc(APP_NOME)}</h1><p>Área do personal</p>
    <label>E-mail<input id="lg-e" name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" autocorrect="off"></label>
    <label>Senha<input id="lg-s" name="password" type="password" autocomplete="current-password"></label>
    <button class="btn pri larg" id="lg-ir" type="submit">Entrar</button><div class="erro" id="lg-x"></div></form>`;
  const ir = async () => {
    $('#lg-x').textContent = ''; $('#lg-ir').disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('#lg-e').value.trim().toLowerCase(), password: $('#lg-s').value });
    $('#lg-ir').disabled = false;
    if (error) $('#lg-x').textContent = error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : error.message;
  };
  $('#lg-f').onsubmit = (e) => { e.preventDefault(); ir(); };
}
async function rota() {
  if (!sessao) {
    queueState.term = listState.term = '';
    queueState.filter = 'all';
    listState.tab = 'ativos';
    returnTo = null;
    return telaLogin();
  }
  $('#menu').classList.remove('oculto'); $('#sair').classList.remove('oculto');
  const [r, id] = location.hash.replace(/^#\/?/, '').split('/');
  main.dataset.view = r || 'inicio';
  const sec = { aluno: 'alunos', rotina: null, treino: null, aerobico: null, feedbacks: 'inicio', atualizacoes: 'inicio', duvidas: 'inicio', frequencia: 'inicio', retencao: 'inicio', links: 'inicio' }[r] ?? r;
  $$('#menu a').forEach((a) => {
    const active = a.getAttribute('href') === '#/' + (sec || 'inicio');
    a.classList.toggle('sel', active);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $$('.fundo').forEach((f) => f.remove()); // fecha janelas abertas ao trocar de tela
  main.innerHTML = '<p>Carregando…</p>';
  scrollTo(0, 0);
  try {
    if (r === 'aluno') await telaAluno(id);
    else if (r === 'rotina') await telaRotina(id);
    else if (r === 'aerobico') await telaAerobico(id);
    else if (r === 'treino') await telaTreino(id);
    else if (r === 'rotinas') await telaModelos(id);
    else if (r === 'exercicios') await telaExercicios();
    else if (r === 'alunos') await telaAlunos();
    else if (r === 'feedbacks') await telaFeedbacks();
    else if (r === 'atualizacoes') await telaAtualizacoes();
    else if (r === 'duvidas') await telaDuvidas();
    else if (r === 'frequencia') await telaFrequencia();
    else if (r === 'retencao') await telaRetencao();
    else if (r === 'links') await telaLinks(id);
    else await telaInicio();
  } catch (e) { console.error(e); main.innerHTML = `<div class="card"><p>Não foi possível carregar esta tela. ${esc(e.message || '')}</p></div>`; }
}
addEventListener('hashchange', rota);
$('#sair').onclick = () => sb.auth.signOut();
sb.auth.onAuthStateChange((ev, s) => {
  const antes = sessao?.user?.id; sessao = s;
  if (ev === 'INITIAL_SESSION' || antes !== s?.user?.id) setTimeout(rota, 0);
});

// ---------------- início do professor ----------------
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const somaDias = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
const haDias = (d) => { const n = diasEntre(d, hoje()); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`; };
const horaBR = (t) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
const zapAluno = (a, msg) => { const f = String(a?.whatsapp || '').replace(/\D/g, ''); return 'https://wa.me/' + (f ? (f.length <= 11 ? '55' + f : f) : '') + '?text=' + encodeURIComponent(msg); };
const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || '';
function semanaAtual() { const d = new Date(hoje() + 'T12:00'), seg = (d.getDay() + 6) % 7; return [...Array(7)].map((_, i) => somaDias(hoje(), i - seg)); }
async function ultimosTreinos() { // último dia treinado por aluno
  const ss = await q(sb.from('sessoes').select('aluno_id,data').order('data', { ascending: false }).limit(2000));
  const u = {}; ss.forEach((x) => { if (!u[x.aluno_id]) u[x.aluno_id] = x.data; }); return u;
}
const FAIXA_NOME = { branca: 'faixa branca', roxa: 'faixa roxa', preta: 'faixa preta' };
const NIVEL_NOME = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };
function faixaDe(a) { // branca -> roxa (6 meses) -> preta (12 meses); intermediário começa na roxa; avançado já é preta
  const ini = new Date(a.inicio_treino ? a.inicio_treino + 'T12:00' : a.criado_em || Date.now());
  const meses = (Date.now() - ini) / (30.44 * 864e5);
  if (a.nivel_inicial === 'avancado') return 'preta';
  if (a.nivel_inicial === 'intermediario') return meses >= 6 ? 'preta' : 'roxa';
  return meses >= 12 ? 'preta' : meses >= 6 ? 'roxa' : 'branca';
}
const faixaSvg = (f) => `<svg class="faixa-svg f-${f}" viewBox="0 0 26 14" role="img" aria-label="${FAIXA_NOME[f]}"><path d="M1 1.5 11 5v4L1 12.5 3.5 7z"/><path d="M25 1.5 15 5v4l10 3.5L22.5 7z"/><rect x="10" y="3.6" width="6" height="6.8" rx="1.2"/></svg>`;
const ultAval = (a) => (a.avaliacoes || []).slice().sort((x, y) => y.numero - x.numero)[0] || null;
const linkAval = (a) => `${location.origin}/?a=${a.token}`;
function alertasDe(alunos, ult) { // o que o personal precisa ver hoje
  const h = hoje(), md = h.slice(5), lista = [];
  alunos.filter((a) => a.ativo !== false).forEach((a) => {
    const rot = (a.rotinas || []).find((r) => r.ativa);
    if (!rot) lista.push({ a, tipo: 'sem', txt: 'Sem treino liberado' });
    else if (rot.fim) { const n = diasEntre(h, rot.fim); if (n <= 7) lista.push({ a, tipo: 'vence', txt: n < 0 ? 'Treino venceu em ' + dataBR(rot.fim) : n === 0 ? 'Treino vence hoje' : `Treino vence em ${n} dia${n === 1 ? '' : 's'}` }); }
    if (!a.user_id) lista.push({ a, tipo: 'app', txt: 'Ainda não entrou no app' });
    else if (!ult[a.id]) lista.push({ a, tipo: 'sumiu', txt: 'Entrou no app mas ainda não treinou' });
    else if (diasEntre(ult[a.id], h) >= 7) lista.push({ a, tipo: 'sumiu', txt: 'Sem treinar ' + haDias(ult[a.id]) });
    const fx = faixaDe(a);
    if (a.faixa_avisada && a.faixa_avisada !== fx) lista.push({ a, tipo: 'faixa', txt: 'Subiu para ' + FAIXA_NOME[fx] + ' 🥋', fx });
    if (a.data_nascimento) { const dn = a.data_nascimento.slice(5); for (let i = 0; i < 7; i++) if (somaDias(h, i).slice(5) === dn) { lista.push({ a, tipo: 'niver', txt: i ? 'Aniversário em ' + dataBR(somaDias(h, i)).slice(0, 5) : 'Aniversário hoje 🎉' }); break; } }
    if (a.avaliacoes) { // avaliação física (mesmo cadastro do app de avaliação)
      const v = ultAval(a);
      if (!v) lista.push({ a, tipo: 'aval', txt: 'Ainda não fez a avaliação física' });
      else if (v.status === 'concluida') lista.push({ a, tipo: 'revisar', txt: `Avaliação ${v.numero} enviada: falta sua revisão` });
      else if (v.status === 'revisada' && v.reavaliar_em && diasEntre(h, v.reavaliar_em) <= 3) { const n = diasEntre(h, v.reavaliar_em); lista.push({ a, tipo: 'reav', txt: n < 0 ? 'Reavaliação atrasada desde ' + dataBR(v.reavaliar_em) : n === 0 ? 'Reavaliação vence hoje' : `Reavaliação em ${n} dia${n === 1 ? '' : 's'}` }); }
    }
  });
  return lista;
}
async function telaInicio() {
  const desde = somaDias(hoje(), -35);
  const [alunos, ses, duv] = await Promise.all([
    q(sb.from('alunos').select('id,nome,whatsapp,ativo,user_id,data_nascimento,nivel_inicial,inicio_treino,criado_em,faixa_avisada,novo_pelo_link,token,rotinas(id,ativa,fim),avaliacoes(numero,status,reavaliar_em)').order('nome')),
    q(sb.from('sessoes').select('id,aluno_id,data,conta,resolvido').gte('data', desde).order('data', { ascending: false }).limit(2000)),
    q(sb.from('duvidas').select('id,dor').eq('resolvido', false).limit(500)),
  ]);
  const ult = {}; ses.forEach((x) => { if (!ult[x.aluno_id]) ult[x.aluno_id] = x.data; });
  const ativos = alunos.filter((a) => a.ativo !== false), comApp = ativos.filter((a) => a.user_id);
  const semana = new Set(ses.filter((x) => x.conta && diasEntre(x.data, hoje()) < 7).map((x) => x.aluno_id));
  const eng = comApp.length ? Math.round((comApp.filter((a) => semana.has(a.id)).length / comApp.length) * 100) : 0;
  const nFeed = ses.filter((x) => !x.resolvido).length, nDuv = duv.length, nDor = duv.filter((d) => d.dor).length;
  const alerts = alertasDe(alunos, ult);
  const nAlerta = alerts.filter((x) => x.tipo !== 'aval').length; // 'sem avaliação' não entra no contador
  const hr = new Date().getHours(), ola = hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
  let nome = sessao.user.user_metadata?.nome || '';
  if (!nome) { try { nome = (await sb.auth.getUser()).data.user?.user_metadata?.nome || ''; } catch { /* sem nome: só a saudação */ } }
  const dataHoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  if (main.dataset.view !== 'inicio') return;
  dashboard({
    main, students: ativos, alerts, sessions: ses, state: queueState, rate: eng,
    days: Array.from({ length: 7 }, (_, i) => somaDias(hoje(), i - 6)),
    counters: { feedback: nFeed, alerts: nAlerta, questions: nDuv, pain: nDor,
      signups: alunos.filter((a) => a.novo_pelo_link).length },
    greeting: ola + (nome ? ', ' + primeiroNome(nome) : '') + '!',
    date: dataHoje[0].toUpperCase() + dataHoje.slice(1),
    escape: esc, normalize: norm, openStudent: (list) => rememberList('inicio', list),
  });
  restoreList('inicio');
  $('#add').onclick = () => formAluno();
}

const esforcoTxt = (e) => (e == null ? 'Não informou' : `${e}/10 · ${e <= 3 ? 'leve' : e <= 6 ? 'moderado' : e <= 8 ? 'intenso' : 'muito intenso'}`);
const duracao = (a, b) => { if (!a || !b) return ''; const m = Math.round((new Date(b) - new Date(a)) / 6e4); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${m} min`; };
async function telaFeedbacks() {
  let aba = false;
  const ss = await q(sb.from('sessoes').select('id,data,iniciada_em,concluida_em,treino_nome,treino_grupo,feitos,total_exercicios,esforco,comentario,resolvido,alunos(id,nome,whatsapp)').order('concluida_em', { ascending: false }).limit(200));
  main.innerHTML = `<a class="voltar" href="#/inicio">‹ Início</a><h1>Feedbacks</h1><p>O que os alunos registram ao terminar cada treino.</p>
    <div class="abas" style="margin-top:12px"><button data-aba="0" class="sel">Feedbacks</button><button data-aba="1">Resolvidos</button></div>
    <div class="cab" style="margin-top:12px"><input id="busca" placeholder="Pesquisar por aluno" style="flex:1;min-width:180px"><button class="btn pri" id="todos">Resolver todos</button></div>
    <div class="lista" id="lista"></div>`;
  const desenha = () => {
    const t = norm($('#busca').value), vis = ss.filter((s) => s.resolvido === aba && norm(s.alunos?.nome).includes(t));
    $('#todos').classList.toggle('oculto', aba || !vis.length);
    $('#lista').innerHTML = vis.map((s) => `<div class="card fb"><div class="cab" style="margin:0"><div><b>${esc(s.alunos?.nome || '')}</b><small>📅 ${dataBR(s.data)} · 🕐 ${horaBR(s.concluida_em)}</small></div><span class="tag azul" style="margin-left:auto">${esc(s.treino_nome || 'Treino')}</span></div>
      <p><b>Intensidade:</b> ${esc(esforcoTxt(s.esforco))}</p>
      <p><b>Feedback:</b> ${s.comentario ? '“' + esc(s.comentario) + '”' : 'O aluno não deixou um comentário.'}</p>
      <div class="tempo"><span>Início <b>${horaBR(s.iniciada_em) || '—'}</b></span><span>Fim <b>${horaBR(s.concluida_em)}</b></span><span>Tempo de treino <b>${duracao(s.iniciada_em, s.concluida_em) || '—'}</b></span><span>Exercícios <b>${s.feitos}/${s.total_exercicios}</b></span></div>
      <div class="acoes" style="margin-top:10px"><a class="btn sec peq" href="#/aluno/${s.alunos?.id}">Ver aluno</a><a class="btn sec peq" target="_blank" rel="noopener" href="${zapAluno(s.alunos, `Olá, ${primeiroNome(s.alunos?.nome)}! Vi seu treino de ${dataBR(s.data).slice(0, 5)} (${s.treino_nome || ''}). `)}">Responder no WhatsApp</a>
      <button class="btn ${aba ? 'sec' : 'pri'} peq" data-res="${s.id}">${aba ? 'Voltar para feedbacks' : 'Resolver'}</button></div></div>`).join('') || `<p class="vazio">${aba ? 'Nenhum feedback resolvido.' : 'Tudo em dia! Nenhum feedback novo.'}</p>`;
    $$('[data-res]').forEach((b) => b.onclick = async () => { const s = ss.find((x) => x.id === b.dataset.res); await q(sb.rpc('marca_resolvido', { p_tabela: 'sessoes', p_ids: [s.id], p_valor: !aba })); s.resolvido = !aba; desenha(); });
  };
  $$('[data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba === '1'; $$('[data-aba]').forEach((x) => x.classList.toggle('sel', x === b)); desenha(); });
  $('#busca').oninput = desenha;
  $('#todos').onclick = async () => {
    const t = norm($('#busca').value), vis = ss.filter((s) => !s.resolvido && norm(s.alunos?.nome).includes(t));
    if (!vis.length || !(await confirma(`Marcar ${vis.length} feedback${vis.length === 1 ? '' : 's'} como resolvido${vis.length === 1 ? '' : 's'}?`, 'Resolver todos'))) return;
    await q(sb.rpc('marca_resolvido', { p_tabela: 'sessoes', p_ids: vis.map((s) => s.id), p_valor: true })); vis.forEach((s) => (s.resolvido = true)); desenha();
  };
  desenha();
}

async function telaAtualizacoes() {
  const [alunos, ult] = await Promise.all([q(sb.from('alunos').select('id,nome,whatsapp,ativo,user_id,data_nascimento,nivel_inicial,inicio_treino,criado_em,faixa_avisada,token,rotinas(id,ativa,fim),avaliacoes(numero,status,reavaliar_em)').order('nome')), ultimosTreinos()]);
  // primeira vez: guarda a faixa atual de cada aluno sem avisar (só avisa quando subir daqui pra frente)
  const semAviso = alunos.filter((a) => !a.faixa_avisada);
  if (semAviso.length) await Promise.all(semAviso.map((a) => { a.faixa_avisada = faixaDe(a); return sb.from('alunos').update({ faixa_avisada: a.faixa_avisada }).eq('id', a.id); }));
  const al = alertasDe(alunos, ult);
  const GR = [['faixa', '🥋 Subiram de faixa: enviar prêmio'], ['vence', '⏰ Treino vencendo'], ['sem', '📋 Sem treino liberado'], ['sumiu', '😴 Sem treinar'], ['app', '📲 Ainda não entraram no app'], ['niver', '🎂 Aniversários da semana'], ['revisar', '📋 Avaliações para revisar'], ['reav', '🔁 Reavaliação (a cada 60 dias)'], ['aval', '📝 Ainda sem avaliação física']];
  const MSG = { vence: (a) => `Olá, ${primeiroNome(a.nome)}! Seu treino está perto de vencer. Vamos montar o próximo?`, sumiu: (a) => `Olá, ${primeiroNome(a.nome)}! Senti sua falta nos treinos. Está tudo bem?`, app: (a) => `Olá, ${primeiroNome(a.nome)}! Já conseguiu entrar no app de treinos?`, niver: (a) => `Feliz aniversário, ${primeiroNome(a.nome)}! 🎉 Muita saúde e bons treinos!`, sem: (a) => `Olá, ${primeiroNome(a.nome)}! Já já seu treino novo estará no app.`, revisar: (a) => `Olá, ${primeiroNome(a.nome)}! Recebi sua avaliação física. Já já te passo o resultado e os ajustes no treino.`, reav: (a) => `Olá, ${primeiroNome(a.nome)}! Chegou a hora da sua reavaliação física (a cada 60 dias). Abra o app de treino e toque em Avaliação física, ou faça por aqui: ${linkAval(a)}`, aval: (a) => `Olá, ${primeiroNome(a.nome)}! Falta só a sua avaliação física: são uns 20 minutos pelo celular (anamnese e 5 testes de mobilidade). Abra o app de treino e toque em Avaliação física, ou faça por aqui: ${linkAval(a)}`, faixa: (a) => `Parabéns, ${primeiroNome(a.nome)}! 🥋 Você agora é ${FAIXA_NOME[faixaDe(a)]}! Seu tempo de treino e sua constância te levaram ao próximo nível. Tenho um presente para você!` };
  main.innerHTML = `<a class="voltar" href="#/inicio">‹ Início</a><h1>Atualizações</h1><p>O que precisa da sua atenção hoje.</p>
    ${GR.map(([k, tit]) => { const l = al.filter((x) => x.tipo === k); return l.length ? `<div class="card"><h2>${tit} <span class="tag">${l.length}</span></h2><div class="lista" style="margin-top:10px">${l.map((x) => `<div class="linha" style="cursor:default"><div class="av">${esc(x.a.nome[0].toUpperCase())}</div><div class="nm"><a href="#/aluno/${x.a.id}"><b>${esc(x.a.nome)}</b></a><small>${esc(x.txt)}</small></div><a class="btn sec peq" target="_blank" rel="noopener" href="${zapAluno(x.a, MSG[k](x.a))}">WhatsApp</a>${k === 'faixa' ? `<button class="btn pri peq" data-premio="${x.a.id}" data-fx="${x.fx}">Prêmio enviado</button>` : ''}${k === 'revisar' ? `<a class="btn pri peq" target="_blank" rel="noopener" href="/painel.html?aluno=${x.a.id}">Revisar</a>` : ''}</div>`).join('')}</div></div>` : ''; }).join('') || '<div class="card"><p class="vazio">Nada pendente. Tudo em dia! ✅</p></div>'}`;
  $$('[data-premio]').forEach((b) => b.onclick = async () => { await q(sb.from('alunos').update({ faixa_avisada: b.dataset.fx }).eq('id', b.dataset.premio)); toast('Marcado. 🥋'); telaAtualizacoes(); });
}

async function telaDuvidas() {
  let aba = false, soDor = false;
  const dd = await q(sb.from('duvidas').select('id,pergunta,resposta,dor,resolvido,criado_em,alunos(id,nome,whatsapp)').order('criado_em', { ascending: false }).limit(300));
  main.innerHTML = `<a class="voltar" href="#/inicio">‹ Início</a><h1>Dúvidas da IA</h1><p>Perguntas que os alunos fizeram ao assistente e o que ele respondeu.</p>
    <div class="abas" style="margin-top:12px"><button data-aba="0" class="sel">Novas</button><button data-aba="1">Resolvidas</button></div>
    <div class="cab" style="margin-top:12px"><input id="busca" placeholder="Pesquisar por aluno" style="flex:1;min-width:180px"><label class="chk" style="margin:0"><input type="checkbox" id="dor"> Só com dor ⚠️</label><button class="btn pri" id="todos">Resolver todas</button></div>
    <div class="lista" id="lista"></div>`;
  const filtra = () => { const t = norm($('#busca').value); return dd.filter((d) => d.resolvido === aba && (!soDor || d.dor) && norm(d.alunos?.nome).includes(t)); };
  const desenha = () => {
    const vis = filtra(); $('#todos').classList.toggle('oculto', aba || !vis.length);
    $('#lista').innerHTML = vis.map((d) => `<div class="card fb ${d.dor ? 'dor' : ''}"><div class="cab" style="margin:0"><div><b>${d.dor ? '⚠️ ' : ''}${esc(d.alunos?.nome || '')}</b><small>📅 ${dataBR(d.criado_em)} · 🕐 ${horaBR(d.criado_em)}</small></div></div>
      <p><b>Pergunta:</b> ${esc(d.pergunta)}</p><p><b>Assistente:</b> ${esc(d.resposta || '')}</p>
      <div class="acoes" style="margin-top:10px"><a class="btn sec peq" href="#/aluno/${d.alunos?.id}">Ver aluno</a><a class="btn sec peq" target="_blank" rel="noopener" href="${zapAluno(d.alunos, `Olá, ${primeiroNome(d.alunos?.nome)}! Vi sua dúvida no app: "${d.pergunta.slice(0, 120)}". `)}">Responder no WhatsApp</a>
      <button class="btn ${aba ? 'sec' : 'pri'} peq" data-res="${d.id}">${aba ? 'Voltar para novas' : 'Resolver'}</button></div></div>`).join('') || `<p class="vazio">${aba ? 'Nenhuma dúvida resolvida.' : 'Nenhuma dúvida nova.'}</p>`;
    $$('[data-res]').forEach((b) => b.onclick = async () => { const d = dd.find((x) => x.id === b.dataset.res); await q(sb.rpc('marca_resolvido', { p_tabela: 'duvidas', p_ids: [d.id], p_valor: !aba })); d.resolvido = !aba; desenha(); });
  };
  $$('[data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba === '1'; $$('[data-aba]').forEach((x) => x.classList.toggle('sel', x === b)); desenha(); });
  $('#busca').oninput = desenha; $('#dor').onchange = (e) => { soDor = e.target.checked; desenha(); };
  $('#todos').onclick = async () => {
    const vis = filtra(); if (!vis.length || !(await confirma(`Marcar ${vis.length} dúvida${vis.length === 1 ? '' : 's'} como resolvida${vis.length === 1 ? '' : 's'}?`, 'Resolver todas'))) return;
    await q(sb.rpc('marca_resolvido', { p_tabela: 'duvidas', p_ids: vis.map((d) => d.id), p_valor: true })); vis.forEach((d) => (d.resolvido = true)); desenha();
  };
  desenha();
}

let tipoFreq = 'mus';
async function telaFrequencia() {
  const h = hoje(), desde = somaDias(h, -27);
  const [alunos, sesT, ult, aerT] = await Promise.all([
    q(sb.from('alunos').select('id,nome,whatsapp,ativo,user_id').neq('ativo', false).order('nome')),
    q(sb.from('sessoes').select('aluno_id,data,conta,treino_id').gte('data', desde).limit(3000)),
    ultimosTreinos(),
    q(sb.from('treinos').select('id,rotinas!inner(tipo)').eq('rotinas.tipo', 'aerobico')),
  ]);
  // separa musculação e aeróbico pelo tipo da rotina do treino
  const aerIds = new Set(aerT.map((t) => t.id));
  const ses = sesT.filter((x) => (tipoFreq === 'aer') === aerIds.has(x.treino_id));
  const nTreinos = ses.filter((x) => tipoFreq === 'aer' || x.conta).length;
  const dias = {}; ses.filter((x) => tipoFreq === 'aer' || x.conta).forEach((x) => { (dias[x.aluno_id] ||= new Set()).add(x.data); });
  const sem = (id, k) => { const ini = somaDias(h, -7 * (k + 1) + 1), fim = somaDias(h, -7 * k); return [...(dias[id] || [])].filter((d) => d >= ini && d <= fim).length; };
  const linhas = alunos.map((a) => ({ a, s: [3, 2, 1, 0].map((k) => sem(a.id, k)), u: ult[a.id] })).map((x) => ({ ...x, media: x.s.reduce((p, c) => p + c, 0) / 4 }));
  let ord = 'media';
  const comApp = alunos.filter((a) => a.user_id), treinaram = comApp.filter((a) => sem(a.id, 0) > 0).length;
  main.innerHTML = `<a class="voltar" href="#/inicio">‹ Início</a><h1>Relatório de frequência</h1>
    <div class="seg-f abas" style="margin:10px 0"><button data-tf="mus" class="${tipoFreq === 'mus' ? 'sel' : ''}">🏋️ Musculação</button><button data-tf="aer" class="${tipoFreq === 'aer' ? 'sel' : ''}">🏃 Aeróbico</button></div>
    <p>Dias com ${tipoFreq === 'aer' ? 'aeróbico feito' : 'treino de musculação (só os que contaram)'} por semana, nas últimas 4 semanas. Total no período: <b style="color:var(--txt)">${nTreinos} treino${nTreinos === 1 ? '' : 's'}</b>.</p>
    <div class="kpis"><div><b>${comApp.length ? Math.round((treinaram / comApp.length) * 100) : 0}%</b><small>dos alunos com app treinaram nos últimos 7 dias</small></div><div><b>${treinaram}</b><small>alunos treinaram na semana</small></div><div><b>${comApp.length - treinaram}</b><small>com app e sem treinar na semana</small></div></div>
    <div class="abas" style="margin-top:14px"><button data-o="media" class="sel">Mais frequentes</button><button data-o="sumidos">Mais tempo sem treinar</button><button data-o="nome">Nome</button></div>
    <div class="card" style="padding:8px 12px"><div class="freq-tit"><span>Aluno</span><span>3 sem. atrás</span><span>2 sem.</span><span>Sem. passada</span><span>Esta sem.</span><span>Média</span></div><div id="fl"></div></div>`;
  const desenha = () => {
    const l = [...linhas].sort(ord === 'nome' ? (x, y) => x.a.nome.localeCompare(y.a.nome) : ord === 'media' ? (x, y) => y.media - x.media || x.a.nome.localeCompare(y.a.nome) : (x, y) => (x.u || '0000') .localeCompare(y.u || '0000'));
    $('#fl').innerHTML = l.map((x) => `<a class="freq" href="#/aluno/${x.a.id}"><span><b>${esc(x.a.nome)}</b><small>${x.u ? 'Último treino ' + haDias(x.u) : x.a.user_id ? 'Ainda não treinou' : 'Sem acesso ao app'}</small></span>${x.s.map((n) => `<span><i class="f${Math.min(n, 6)}">${n}</i></span>`).join('')}<span><b>${x.media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</b><small>/sem.</small></span></a>`).join('') || '<p class="vazio">Nenhum aluno ativo.</p>';
  };
  $$('[data-tf]').forEach((b) => b.onclick = () => { tipoFreq = b.dataset.tf; rota(); });
  $$('[data-o]').forEach((b) => b.onclick = () => { ord = b.dataset.o; $$('[data-o]').forEach((x) => x.classList.toggle('sel', x === b)); desenha(); });
  desenha();
}

// ---------------- link de cadastro e desafios ----------------
const urlLink = (l) => `${location.origin}/treinos/cadastro.html?c=${l.codigo}`;
async function telaLinks(lid) {
  const [ls, als] = await Promise.all([
    q(sb.from('links_cadastro').select('*, rotinas(nome)').order('criado_em', { ascending: false })),
    q(sb.from('alunos').select('id,nome,whatsapp,ativo,user_id,origem_link,novo_pelo_link,criado_em').not('origem_link', 'is', null).order('criado_em', { ascending: false })),
  ]);
  const l = lid && ls.find((x) => x.id === lid);
  if (l) return telaLinkDet(l, als.filter((a) => a.origem_link === l.id));
  const n = (id) => als.filter((a) => a.origem_link === id).length;
  main.innerHTML = `<a class="voltar" href="#/inicio">‹ Início</a><div class="cab"><div><h1>Link de cadastro e desafios</h1><p>Mande o link na bio ou no WhatsApp. A pessoa se cadastra sozinha e aparece na sua lista de alunos.</p></div>
    <div class="acoes"><button class="btn sec" id="nl-c">+ Link de cadastro</button><button class="btn pri" id="nl-d">+ Desafio</button></div></div>
    <div class="lista">${ls.map((x) => `<a class="linha" href="#/links/${x.id}"><div class="nm"><b>${x.tipo === 'desafio' ? '🏁 ' : '🔗 '}${esc(x.nome)}</b><small>${x.tipo === 'desafio' ? 'Desafio' + (x.inicio ? ' · ' + dataBR(x.inicio) + (x.fim ? ' a ' + dataBR(x.fim) : '') : '') + (x.rotinas ? ' · ' + esc(x.rotinas.nome) : '') : 'Cadastro de aluno'}</small></div>
      <span class="tag ${x.ativo ? 'ok' : ''}">${x.ativo ? 'Aberto' : 'Fechado'}</span><span class="tag azul">${n(x.id)} inscrito${n(x.id) === 1 ? '' : 's'}</span><span class="seta">›</span></a>`).join('') || '<p class="vazio">Nenhum link ainda. Crie um link de cadastro para a bio ou um desafio.</p>'}</div>`;
  $('#nl-c').onclick = () => formLink({ tipo: 'cadastro' });
  $('#nl-d').onclick = () => formLink({ tipo: 'desafio' });
}
async function formLink(l) {
  const des = l.tipo === 'desafio';
  const mods = des ? await q(sb.from('rotinas').select('id,nome,tipo').is('aluno_id', null).is('excluida_em', null).neq('tipo', 'aerobico').order('nome')) : [];
  const m = modal(`<h2>${l.id ? 'Editar' : 'Novo'} ${des ? 'desafio' : 'link de cadastro'}</h2>
    <label>Nome (aparece na página)<input id="lk-nome" maxlength="80" value="${esc(l.nome || '')}" placeholder="${des ? 'Ex.: Desafio 21 dias Shape 12' : 'Ex.: Cadastro de alunos'}"></label>
    <label>Texto da página (opcional)<textarea id="lk-desc" rows="3" maxlength="500" placeholder="Ex.: 21 dias de treino guiado pelo app, grátis.">${esc(l.descricao || '')}</textarea></label>
    ${des ? `<label>Rotina que todo inscrito recebe<select id="lk-rot"><option value="">Nenhuma (eu monto depois)</option>${mods.map((r) => `<option value="${r.id}" ${r.id === l.rotina_modelo_id ? 'selected' : ''}>${esc(r.nome)}</option>`).join('')}</select></label>
    <div class="grade3"><label>Início<input type="date" id="lk-ini" value="${l.inicio || ''}"></label><label>Fim<input type="date" id="lk-fim" value="${l.fim || ''}"></label><label>Inscrições até<input type="date" id="lk-ate" value="${l.inscricao_ate || ''}"></label></div>` : ''}
    <div class="acoes"><button class="btn sec" data-n>Cancelar</button><button class="btn pri" data-s>Salvar</button></div>`, 'largo');
  $('[data-n]', m).onclick = () => m.remove();
  $('[data-s]', m).onclick = async () => {
    const v = { tipo: l.tipo, nome: $('#lk-nome', m).value.trim(), descricao: $('#lk-desc', m).value.trim() || null };
    if (!v.nome) return toast('Dê um nome.');
    if (des) Object.assign(v, { rotina_modelo_id: $('#lk-rot', m).value || null, inicio: $('#lk-ini', m).value || null, fim: $('#lk-fim', m).value || null, inscricao_ate: $('#lk-ate', m).value || null });
    if (v.inicio && v.fim && v.fim < v.inicio) return toast('O fim está antes do início.');
    const r = l.id ? (await q(sb.from('links_cadastro').update(v).eq('id', l.id)), l) : await q(sb.from('links_cadastro').insert(v).select('id').single());
    m.remove(); toast('Salvo.'); if (location.hash === '#/links/' + r.id) rota(); else location.hash = '#/links/' + r.id;
  };
}
function telaLinkDet(l, ins) {
  const url = urlLink(l), des = l.tipo === 'desafio', acabou = des && l.fim && l.fim < hoje();
  main.innerHTML = `<a class="voltar" href="#/links">‹ Links e desafios</a><div class="cab"><div><h1>${des ? '🏁 ' : '🔗 '}${esc(l.nome)}</h1><p>${des ? `Desafio${l.inicio ? ' de ' + dataBR(l.inicio) : ''}${l.fim ? ' a ' + dataBR(l.fim) : ''}${l.rotinas ? ' · rotina: ' + esc(l.rotinas.nome) : ' · sem rotina automática'}` : 'Cadastro de aluno'}</p></div>
    <div class="acoes"><button class="btn sec" id="lk-ed">Editar</button></div></div>
    <div class="card"><h2>Link para divulgar</h2><input readonly value="${esc(url)}" id="lk-url" style="margin-top:8px">
      <div class="acoes" style="justify-content:flex-start;margin-top:10px"><button class="btn pri" id="lk-cp">Copiar link</button><a class="btn sec" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent((des ? `Bora participar do ${l.nome}? Inscreva-se aqui: ` : 'Faça seu cadastro aqui: ') + url)}">Mandar no WhatsApp</a><a class="btn sec" target="_blank" rel="noopener" href="${esc(url)}">Ver página</a></div>
      <label class="chk" style="margin-top:12px"><input type="checkbox" id="lk-at" ${l.ativo ? 'checked' : ''}> Inscrições abertas</label></div>
    <div class="card"><div class="cab" style="margin:0"><h2>Inscritos · ${ins.length}</h2></div>
      <p style="font-size:13px">${ins.some((a) => !a.user_id) ? 'Quem está sem acesso ao app: abra a ficha e toque em Opções › Informações de login › Enviar acesso pelo WhatsApp.' : ''}${acabou ? ' O desafio acabou: decida quem continua como aluno. Quem não continuar, inative.' : ''}</p>
      <div class="lista" style="margin-top:8px">${ins.map((a) => `<div class="rot-l"><a class="linha" href="#/aluno/${a.id}"><div class="nm"><b>${esc(a.nome)}</b><small>Inscrito em ${dataBR(a.criado_em.slice(0, 10))}</small></div>
        ${a.novo_pelo_link ? '<span class="tag azul">Novo</span>' : ''}<span class="tag ${a.ativo === false ? '' : a.user_id ? 'ok' : 'alerta'}">${a.ativo === false ? 'Inativo' : a.user_id ? 'Com app' : 'Sem acesso ainda'}</span></a>
        ${acabou && a.ativo !== false ? `<button class="btn sec peq" data-inat="${a.id}">Não continua</button>` : ''}</div>`).join('') || '<p class="vazio">Ninguém se inscreveu ainda.</p>'}</div></div>
    <button class="link perigo" id="lk-del" style="margin-top:10px">Excluir link (os alunos inscritos continuam)</button>`;
  $('#lk-cp').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Link copiado.'); } catch { $('#lk-url').select(); toast('Selecione e copie o link.'); } };
  $('#lk-ed').onclick = () => formLink(l);
  $('#lk-at').onchange = async (e) => { await q(sb.from('links_cadastro').update({ ativo: e.target.checked }).eq('id', l.id)); toast(e.target.checked ? 'Inscrições abertas.' : 'Inscrições fechadas.'); };
  $$('[data-inat]').forEach((b) => b.onclick = async () => { await q(sb.from('alunos').update({ ativo: false }).eq('id', b.dataset.inat)); toast('Aluno inativado.'); rota(); });
  $('#lk-del').onclick = async () => { if (!await confirma('Excluir este link? A página para de funcionar. Os alunos que se inscreveram continuam na sua lista.')) return; await q(sb.from('links_cadastro').delete().eq('id', l.id)); location.hash = '#/links'; };
}

// ---------------- retenção ----------------
// Engajado: média >= 3 dias/semana nas últimas 4 semanas e treinou nos últimos 5 dias
// Oscilando: treinou nos últimos 5 dias, média < 3 · Em risco: 5 a 29 dias sem treinar
// Abandono: 30+ dias sem treinar · Recuperado: voltou nos últimos 7 dias depois de 14+ dias parado
const RET = {
  eng: ['Engajado', 'ok', 'Treina 3x ou mais por semana'],
  osc: ['Oscilando', 'azul', 'Treina, mas menos de 3x por semana'],
  rec: ['Recuperado', 'ok', 'Voltou a treinar depois de 14+ dias parado'],
  ris: ['Em risco', 'alerta', '5 a 29 dias sem treinar'],
  aba: ['Abandono', 'ruim', '30 dias ou mais sem treinar'],
  nunca: ['Ainda não treinou', '', 'Tem acesso ao app, mas nunca treinou'],
};
let filtroRet = '';
async function telaRetencao() {
  const h = hoje();
  const [alunos, ses] = await Promise.all([
    q(sb.from('alunos').select('id,nome,whatsapp,ativo,user_id,criado_em').order('nome')),
    q(sb.from('sessoes').select('aluno_id,data').eq('conta', true).gte('data', somaDias(h, -120)).order('data').limit(5000)),
  ]);
  const dias = {}; ses.forEach((x) => { const l = (dias[x.aluno_id] ||= []); if (l[l.length - 1] !== x.data) l.push(x.data); });
  const ativos = alunos.filter((a) => a.ativo !== false), comApp = ativos.filter((a) => a.user_id);
  const cl = comApp.map((a) => {
    const d = dias[a.id] || [], ult = d[d.length - 1] || null, sem = ult ? diasEntre(ult, h) : null;
    const media = d.filter((x) => diasEntre(x, h) < 28).length / 4;
    let gapAntes = 0; // maior pausa antes do treino mais recente (para "Recuperado")
    if (d.length >= 2) { const rec = d.filter((x) => diasEntre(x, h) < 7); const i = d.indexOf(rec[0]); if (i > 0) gapAntes = diasEntre(d[i - 1], d[i]); }
    const k = ult == null ? 'nunca' : sem >= 30 ? 'aba' : sem >= 5 ? 'ris' : gapAntes >= 14 ? 'rec' : media >= 3 ? 'eng' : 'osc';
    return { a, k, ult, media };
  });
  const n = (k) => cl.filter((x) => x.k === k).length;
  const engaj = comApp.length ? Math.round(((n('eng') + n('osc') + n('rec')) / comApp.length) * 100) : 0;
  const ini = h.slice(0, 8) + '01', iniAnt = somaDias(ini, -1).slice(0, 8) + '01';
  const novosMes = alunos.filter((a) => a.criado_em?.slice(0, 10) >= ini).length, novosAnt = alunos.filter((a) => a.criado_em?.slice(0, 10) >= iniAnt && a.criado_em.slice(0, 10) < ini).length;
  main.innerHTML = `<a class="voltar" href="#/inicio">‹ Início</a><h1>Retenção</h1><p>Como estão os alunos ativos com acesso ao app.</p>
    <div class="kpis"><div><b>${ativos.length}</b><small>alunos ativos (${comApp.length} com app)</small></div><div><b>${engaj}%</b><small>engajamento: treinaram nos últimos 5 dias</small></div><div><b>${novosMes >= 0 ? '+' + novosMes : novosMes}</b><small>alunos novos este mês (mês passado: ${novosAnt})</small></div></div>
    <div class="ret-cats">${Object.entries(RET).map(([k, v]) => `<button data-rk="${k}" class="${filtroRet === k ? 'sel' : ''}"><b>${n(k)}</b><span class="tag ${v[1]}">${v[0]}</span><small>${v[2]}</small></button>`).join('')}</div>
    <div class="card"><input id="rb" class="busca" placeholder="Procurar aluno"><div class="lista" id="rl" style="margin-top:10px"></div></div>`;
  const desenha = () => {
    const t = norm($('#rb').value);
    const l = cl.filter((x) => (!filtroRet || x.k === filtroRet) && norm(x.a.nome).includes(t)).sort((x, y) => (x.ult || '').localeCompare(y.ult || ''));
    $('#rl').innerHTML = l.map((x) => `<div class="rot-l"><a class="linha" href="#/aluno/${x.a.id}"><div class="nm"><b>${esc(x.a.nome)}</b><small>${x.ult ? 'Último treino ' + haDias(x.ult) + ' · ' + x.media.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'x por semana' : 'Nunca treinou no app'}</small></div><span class="tag ${RET[x.k][1]}">${RET[x.k][0]}</span></a>
      ${['ris', 'aba', 'nunca'].includes(x.k) && x.a.whatsapp ? `<a class="btn sec peq" target="_blank" rel="noopener" title="Chamar no WhatsApp" href="${zapAluno(x.a, `Oi, ${primeiroNome(x.a.nome)}! Senti sua falta nos treinos. Está tudo bem? Bora voltar essa semana? 💪`)}">💬</a>` : ''}</div>`).join('') || '<p class="vazio">Nenhum aluno aqui.</p>';
  };
  $('#rb').oninput = desenha;
  $$('[data-rk]').forEach((b) => b.onclick = () => { filtroRet = filtroRet === b.dataset.rk ? '' : b.dataset.rk; $$('[data-rk]').forEach((x) => x.classList.toggle('sel', x.dataset.rk === filtroRet)); desenha(); });
  desenha();
}

// ---------------- alunos ----------------
async function telaAlunos() {
  const [alunos, ult] = await Promise.all([
    q(sb.from('alunos').select('id,nome,email,whatsapp,sexo,ativo,rotinas(id,ativa)').order('nome')),
    ultimosTreinos(),
  ]);
  if (main.dataset.view !== 'alunos') return;
  let aba = listState.tab, matches = [];
  const nAt = alunos.filter((a) => a.ativo !== false).length;
  main.innerHTML = `<a class="voltar" href="#/inicio">‹ Início</a><div class="cab"><h1>Alunos</h1><div class="acoes"><button class="btn pri" id="novo">+ Adicionar aluno</button></div></div>
    <div class="abas"><button data-aba="ativos" class="sel">Ativos (${nAt})</button><button data-aba="inativos">Inativos (${alunos.length - nAt})</button></div>
    <input id="busca" aria-label="Buscar aluno" type="search" placeholder="Buscar aluno…" style="margin-top:12px"><div class="lista" id="lista" style="margin-top:12px"></div>`;
  const desenha = () => {
    listState.tab = aba;
    listState.term = $('#busca').value;
    const t = norm(listState.term.trim());
    $$('[data-aba]').forEach((b) => {
      b.classList.toggle('sel', b.dataset.aba === aba);
      b.setAttribute('aria-pressed', String(b.dataset.aba === aba));
    });
    matches = alunos.filter((a) => (aba === 'ativos') === (a.ativo !== false) && norm(a.nome).includes(t));
    $('#lista').innerHTML = matches.map((a) => {
      const at = (a.rotinas || []).filter((r) => r.ativa).length, d = ult[a.id];
      return `<a class="linha" href="#/aluno/${a.id}"><div class="av">${esc((a.nome || '?')[0].toUpperCase())}</div>
        <div class="nm"><b>${esc(a.nome)}</b><small>${d ? 'Último treino ' + haDias(d) : 'Ainda não treinou pelo app'}</small></div>
        <span class="tag ${at ? 'ok' : 'alerta'}">${at ? 'Com treino' : 'Sem treino'}</span></a>`;
    }).join('') || '<p class="vazio">Nenhum aluno aqui.</p>';
  };
  $$('[data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba; desenha(); });
  $('#busca').value = listState.term;
  $('#busca').oninput = desenha;
  $('#lista').onclick = (e) => { if (e.target.closest('a')) rememberList('alunos', matches.map(({ id, nome }) => ({ id, nome }))); };
  desenha();
  restoreList('alunos');
  $('#novo').onclick = () => formAluno();
}
function formAluno(a = {}) {
  const m = modal(`<h2>${a.id ? 'Editar aluno' : 'Novo aluno'}</h2>
    <label>Nome<input name="nome" value="${esc(a.nome || '')}"></label>
    <label>E-mail (é por ele que o aluno vai entrar no app)<input name="email" type="email" value="${esc(a.email || '')}"></label>
    <div class="grade"><label>WhatsApp<input name="whatsapp" value="${esc(a.whatsapp || '')}" placeholder="(17) 99999-9999"></label>
    <label>Sexo<select name="sexo"><option value="">—</option><option value="F" ${a.sexo === 'F' ? 'selected' : ''}>Feminino</option><option value="M" ${a.sexo === 'M' ? 'selected' : ''}>Masculino</option></select></label>
    <label>Data de nascimento<input name="data_nascimento" type="date" value="${esc(a.data_nascimento || '')}"></label></div>
    <div class="grade"><label>Nível ao entrar<select name="nivel_inicial">${Object.entries(NIVEL_NOME).map(([k, n]) => `<option value="${k}" ${(a.nivel_inicial || 'iniciante') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>Treina com você desde<input name="inicio_treino" type="date" value="${esc(a.inicio_treino || (a.criado_em || '').slice(0, 10))}"></label></div>
    <p style="font-size:12.5px;color:var(--sub);margin-top:-4px">A anamnese preenche o nível sozinha. Iniciante começa na faixa branca, intermediário na roxa e avançado na preta; a cada 6 meses sobe uma faixa.</p>
    <div class="acoes"><button class="btn sec" data-n>Cancelar</button><button class="btn pri" data-s>Salvar</button></div>`);
  $('[data-n]', m).onclick = () => m.remove();
  $('[data-s]', m).onclick = async () => {
    const v = Object.fromEntries($$('input,select', m).map((i) => [i.name, i.value.trim() || null]));
    if (!v.nome) return toast('Informe o nome do aluno.');
    if (v.email) v.email = v.email.toLowerCase();
    if (!v.nivel_inicial) delete v.nivel_inicial;
    if (a.id && v.nivel_inicial && v.nivel_inicial !== (a.nivel_inicial || 'iniciante')) v.nivel_manual = true; // o personal decidiu: a anamnese não muda mais
    if (a.id && v.inicio_treino === (a.criado_em || '').slice(0, 10) && !a.inicio_treino) v.inicio_treino = null;
    if (a.id) { await q(sb.from('alunos').update(v).eq('id', a.id)); m.remove(); rota(); }
    else { const n = await q(sb.from('alunos').insert(v).select('id').single()); m.remove(); location.hash = '#/aluno/' + n.id; }
  };
}
function escolheAluno(cb, titulo = 'Enviar para qual aluno?', exceto = null) {
  q(sb.from('alunos').select('id,nome').neq('ativo', false).order('nome')).then((todos) => {
    const alunos = todos.filter((a) => a.id !== exceto);
    const m = modal(`<h2>${esc(titulo)}</h2><input id="ba" placeholder="Buscar aluno…" style="margin-top:12px"><div class="lista rolagem" id="la" style="margin-top:10px"></div><div class="acoes"><button class="btn sec" data-n>Cancelar</button></div>`);
    const des = () => {
      const t = norm($('#ba', m).value);
      $('#la', m).innerHTML = alunos.filter((a) => norm(a.nome).includes(t)).map((a) => `<button class="linha" data-id="${a.id}"><div class="av">${esc(a.nome[0].toUpperCase())}</div><div class="nm"><b>${esc(a.nome)}</b></div></button>`).join('') || '<p class="vazio">Nenhum aluno.</p>';
      $$('[data-id]', m).forEach((b) => b.onclick = () => { m.remove(); cb(b.dataset.id); });
    };
    $('#ba', m).oninput = des; des();
    $('[data-n]', m).onclick = () => m.remove();
  });
}

// ---------------- aluno ----------------
const linhaRotina = (r, comStatus) => `<a class="linha" href="#/${r.tipo === 'aerobico' ? 'aerobico' : 'rotina'}/${r.id}"><div class="nm"><b>${r.tipo === 'aerobico' ? '🏃 ' : ''}${esc(r.nome)}</b>
  <small>${esc([r.objetivo, r.nivel].filter(Boolean).join(' | '))}${r.inicio ? ' · desde ' + dataBR(r.inicio) : ''}${r.fim ? ' até ' + dataBR(r.fim) : ''}</small></div>
  <span class="tag">${(r.treinos || []).length} treino${(r.treinos || []).length === 1 ? '' : 's'}</span>
  ${comStatus ? `<span class="tag ${r.ativa ? 'ok' : ''}">${r.ativa ? 'Ativa' : 'Arquivada'}</span>` : ''}</a>`;

const vistaFicha = {}; // lembra se a ficha estava em Treinos ou Aeróbico
async function fotosFicha(a) {
  const gallery = $('#fotos-p');
  const { data: ff, error } = await sb.from('fotos_progresso').select('data,pose,caminho,peso_kg').eq('aluno_id', a.id).order('data', { ascending: false }).limit(90);
  if (error || !gallery?.isConnected) return; // recurso ainda não ativado no banco
  $('#c-fotos').classList.remove('oculto');
  if (!ff.length) { gallery.innerHTML = `<p class="vazio">Nenhuma foto ainda.</p>`; return; }
  const { data: su } = await sb.storage.from('progresso').createSignedUrls(ff.map((f) => f.caminho), 3600);
  if (!gallery.isConnected) return;
  const url = {}; (su || []).forEach((u) => { if (u.signedUrl) url[u.path] = u.signedUrl; });
  const datas = [...new Set(ff.map((f) => f.data))];
  const POS = ['frente', 'lado', 'costas'];
  const ult = datas[0], dd = diasEntre(ult, hoje());
  gallery.innerHTML = `<p style="font-size:13px">${datas.length} envio${datas.length === 1 ? '' : 's'} · último em ${dataBR(ult)}${dd >= 30 ? ` <span class="tag alerta">atrasado ${dd - 30} dia${dd - 30 === 1 ? '' : 's'}</span>` : ''}</p>` + datas.map((d) => {
    const l = ff.filter((f) => f.data === d), p = l.find((f) => f.peso_kg != null)?.peso_kg;
    return `<p style="margin-top:12px;font-weight:700;color:var(--txt)">${dataBR(d)}${p ? ' · ' + String(p).replace('.', ',') + ' kg' : ''}</p><div style="display:grid;grid-template-columns:repeat(3,minmax(0,160px));gap:8px;margin-top:6px">${POS.map((ps) => { const f = l.find((x) => x.pose === ps); return f && url[f.caminho] ? `<img src="${esc(url[f.caminho])}" alt="${ps}" data-zoomf style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:10px;cursor:zoom-in">` : '<div></div>'; }).join('')}</div>`;
  }).join('');
  $$('#fotos-p [data-zoomf]').forEach((im) => im.onclick = () => { const m = modal(`<img src="${esc(im.src)}" alt="" style="display:block;width:100%;max-height:80vh;object-fit:contain;border-radius:12px"><button class="btn sec larg" data-f>Fechar</button>`); $('[data-f]', m).onclick = () => m.remove(); });
}
async function cardAvalFicha(a) {
  const vs = await q(sb.from('avaliacoes').select('numero,status,criada_em,concluida_em,reavaliar_em').eq('aluno_id', a.id).order('numero', { ascending: false }).limit(1));
  const el = $('#c-aval'); if (!el || location.hash.split('/').at(-1) !== a.id) return;
  const v = vs[0], h = hoje(), link = linkAval(a);
  let tag, txt;
  if (!v) { tag = ['Nunca fez', 'alerta']; txt = 'O aluno faz pelo app de treino (botão no Início) ou pelo link abaixo.'; }
  else if (v.status === 'em_andamento') { tag = ['Em andamento', 'azul']; txt = `Avaliação ${v.numero} começada em ${dataBR(v.criada_em)}.`; }
  else if (v.status === 'concluida') { tag = ['Revisar', 'alerta']; txt = `Avaliação ${v.numero} enviada em ${dataBR(v.concluida_em || v.criada_em)}. Falta a sua revisão.`; }
  else { const n = v.reavaliar_em ? diasEntre(h, v.reavaliar_em) : null; tag = n != null && n <= 0 ? ['Reavaliação liberada', 'ruim'] : ['Em dia', 'ok']; txt = `Avaliação ${v.numero} feita em ${dataBR(v.concluida_em || v.criada_em)}.${v.reavaliar_em ? ` Reavaliação: ${dataBR(v.reavaliar_em)}${n > 0 ? ` (em ${n} dia${n === 1 ? '' : 's'})` : ''}.` : ''}`; }
  el.innerHTML = `<div class="cab" style="margin:0"><h2>📋 Avaliação física</h2><span class="tag ${tag[1]}" style="margin-left:auto">${tag[0]}</span></div>
    <p style="font-size:13.5px;margin-top:6px">${esc(txt)}</p>
    <div class="acoes" style="justify-content:flex-start;margin-top:10px">${v ? `<a class="btn pri peq" target="_blank" rel="noopener" href="/painel.html?aluno=${a.id}">${v.status === 'concluida' ? 'Revisar avaliação' : 'Ver avaliações'}</a>` : ''}
      <a class="btn sec peq" target="_blank" rel="noopener" href="${zapAluno(a, `Olá, ${primeiroNome(a.nome)}! Faça sua avaliação física por aqui (uns 20 minutos pelo celular): ${link}`)}">Mandar link no WhatsApp</a>
      <button class="btn sec peq" id="av-cp">Copiar link</button></div>`;
  $('#av-cp').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copiado.'); } catch { toast(link); } };
}
async function telaAluno(id) {
  const [a, rotsT] = await Promise.all([
    q(sb.from('alunos').select('*').eq('id', id).single()),
    q(sb.from('rotinas').select('id,nome,objetivo,nivel,inicio,fim,ativa,tipo,excluida_em,treinos(id)').eq('aluno_id', id).order('ativa', { ascending: false }).order('criado_em', { ascending: false })),
  ]);
  const rots = rotsT.filter((r) => !r.excluida_em), lixo = rotsT.filter((r) => r.excluida_em);
  if (a.novo_pelo_link) sb.from('alunos').update({ novo_pelo_link: false }).eq('id', id).then(() => {});
  const h = hoje(), dias = semanaAtual();
  const ses4 = await q(sb.from('sessoes').select('data,conta').eq('aluno_id', id).gte('data', somaDias(h, -27)));
  const ultS = await q(sb.from('sessoes').select('data').eq('aluno_id', id).order('data', { ascending: false }).limit(1));
  const feitosDias = new Set(ses4.filter((x) => x.conta).map((x) => x.data)), ult = ultS[0]?.data || null;
  const media = feitosDias.size / 4, semUlt = ult ? diasEntre(ult, h) : null;
  const eng = !a.user_id ? ['Sem app', ''] : semUlt == null ? ['Ainda não treinou', 'alerta'] : semUlt >= 14 ? ['Ausente', 'ruim'] : semUlt >= 7 || media < 2 ? ['Atenção', 'alerta'] : ['Engajado', 'ok'];
  if (main.dataset.view !== 'aluno' || location.hash.split('/').at(-1) !== id) return;
  const inativo = a.ativo === false;
  const mus = rots.filter((r) => r.tipo !== 'aerobico'), aer = rots.filter((r) => r.tipo === 'aerobico');
  main.innerHTML = `${directory(returnTo?.list, id, esc)}<section class="profile-body">
    <a class="voltar" href="#/${returnTo?.view === 'inicio' ? 'inicio' : 'alunos'}">‹ ${returnTo?.view === 'inicio' ? 'Acompanhamento' : 'Alunos'}</a>
    <div class="ficha-cab"><div class="av grande">${esc((a.nome || '?')[0].toUpperCase())}</div><div><h1>${esc(a.nome)} ${faixaSvg(faixaDe(a))}</h1><p style="font-size:13px">${NIVEL_NOME[a.nivel_inicial || 'iniciante']} ao entrar · ${FAIXA_NOME[faixaDe(a)]}</p><p>${inativo ? '<span class="tag alerta">Inativo</span> ' : ''}${esc([a.email, a.whatsapp].filter(Boolean).join(' · ') || 'Sem e-mail cadastrado')}</p></div></div>
    <div class="abas" style="margin-top:14px"><button data-aba="inicio" class="sel">Início</button><button data-aba="opcoes">Opções</button></div>
    <div id="ab-inicio">
    <div class="card atalhos">
      <a href="#" data-ir="rot" class="${!vistaFicha[id] || vistaFicha[id] === 'rot' ? 'sel' : ''}"><span class="ic">${icon('weights')}</span>Treinos</a>
      <a href="#" data-ir="aer" class="${vistaFicha[id] === 'aer' ? 'sel' : ''}"><span class="ic">${icon('heart')}</span>Aeróbico</a>
      <a href="/painel.html?aluno=${a.id}" target="_blank" rel="noopener"><span class="ic">${icon('form')}</span>Avaliações</a>
      <a href="#" data-ir="sess" class="${vistaFicha[id] === 'sess' ? 'sel' : ''}"><span class="ic">${icon('chart')}</span>Progresso</a>
      <a href="#" data-ir="ext" class="${vistaFicha[id] === 'ext' ? 'sel' : ''}"><span class="ic">${icon('plus')}</span>Treinos extras</a>
      <a href="#" data-ir="not" class="${vistaFicha[id] === 'not' ? 'sel' : ''}"><span class="ic">${icon('note')}</span>Anotações e arquivos</a>
    </div>
    <div class="card"><h2>Frequência de treinos</h2><p style="font-size:12.5px">Esta semana</p>
      <div class="semana-p">${dias.map((d, i) => `<div><i class="${feitosDias.has(d) ? 'ok' : d < h ? 'falta' : d === h ? 'hoje' : ''}">${feitosDias.has(d) ? '✓' : d < h ? '✕' : ''}</i><small>${'STQQSSD'[i]}</small></div>`).join('')}</div></div>
    <div class="card" id="c-aval"><h2>📋 Avaliação física</h2><p class="vazio">Carregando…</p></div>
    <div class="card"><div class="cab" style="margin:0"><h2>Engajamento do aluno</h2><span class="tag ${eng[1]}" style="margin-left:auto">${eng[0]}</span></div>
      <div class="kpis dois"><div><small>Último treino</small><b>${ult ? haDias(ult) : '—'}</b></div><div><small>Frequência média</small><b>${media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}x por semana</b></div></div></div>
    <div class="card ${!vistaFicha[id] || vistaFicha[id] === 'rot' ? '' : 'oculto'}" id="c-rot"><div class="cab"><h2>🏋️ Treinos de musculação</h2><div class="acoes"><button class="btn sec" id="clona">Clonar de outro aluno</button><button class="btn sec" id="bib">Usar da biblioteca</button><button class="btn pri" id="nova">+ Nova rotina</button></div></div>
    <div class="lista">${mus.filter((r) => r.ativa).map(linhaRotAluno).join('') || '<p class="vazio">Nenhuma rotina ativa. Crie uma nova, use um modelo da biblioteca ou clone de outro aluno.</p>'}</div>
    ${mus.some((r) => !r.ativa) ? `<details class="antigos"><summary>Treinos antigos (arquivados) · ${mus.filter((r) => !r.ativa).length}</summary><div class="lista">${mus.filter((r) => !r.ativa).map(linhaRotAluno).join('')}</div></details>` : ''}
    ${lixoHtml(lixo.filter((r) => r.tipo !== 'aerobico'))}</div>
    <div class="card ${vistaFicha[id] === 'aer' ? '' : 'oculto'}" id="c-aer"><div class="cab"><div><h2>🏃 Aeróbico</h2><p style="font-size:13px">Planilha de aeróbico (cardio). O aluno vê em um card separado da musculação.</p></div><div class="acoes"><button class="btn pri" id="nova-aer">+ Planilha</button></div></div>
    <div class="lista">${aer.filter((r) => r.ativa).map(linhaRotAluno).join('') || '<p class="vazio">Nenhuma planilha de aeróbico ativa.</p>'}</div>
    ${aer.some((r) => !r.ativa) ? `<details class="antigos"><summary>Arquivadas · ${aer.filter((r) => !r.ativa).length}</summary><div class="lista">${aer.filter((r) => !r.ativa).map(linhaRotAluno).join('')}</div></details>` : ''}
    ${lixoHtml(lixo.filter((r) => r.tipo === 'aerobico'))}</div>
    <div class="card ${vistaFicha[id] === 'ext' ? '' : 'oculto'}" id="c-ext"><div class="cab"><div><h2>⭐ Treinos extras</h2><p style="font-size:13px">Treino avulso para um dia (aula, desafio, treino em casa). Aparece em destaque no app do aluno no dia marcado.</p></div><div class="acoes"><button class="btn pri" id="novo-ext">+ Treino extra</button></div></div>
    <div class="lista" id="exts"><p class="vazio">Carregando…</p></div></div>
    <div id="c-not" class="${vistaFicha[id] === 'not' ? '' : 'oculto'}">
    <div class="card"><h2>📝 Anotações</h2><p style="font-size:13px">Só você vê. Lesões, preferências, combinados, o que conversaram.</p>
      <textarea id="anot" rows="6" style="margin-top:8px" placeholder="Ex.: dor no ombro direito em supino reto; prefere treinar às 6h; viaja em janeiro.">${esc(a.anotacoes || '')}</textarea></div>
    <div class="card"><div class="cab"><div><h2>📎 Arquivos</h2><p style="font-size:13px">PDF, foto ou planilha (até 20 MB). O aluno vê e abre no app.</p></div><div class="acoes"><label class="btn pri" style="cursor:pointer">+ Enviar arquivo<input type="file" id="arq-up" multiple hidden></label></div></div>
      <div class="lista" id="arqs"><p class="vazio">Carregando…</p></div></div></div>
    <div id="c-sess" class="${vistaFicha[id] === 'sess' ? '' : 'oculto'}">
    <div class="card"><h2>📹 Análises de vídeo</h2><p style="font-size:13px">Séries que o aluno filmou e o app analisou. Toque na foto para ampliar.</p><div class="lista" id="anv" style="margin-top:10px"><p class="vazio">Carregando…</p></div></div>
    <div class="card oculto" id="c-fotos"><h2>📸 Fotos de progresso</h2><p style="font-size:13px">O aluno tira frente, lado e costas uma vez por mês pelo app (ele recebe o lembrete no Início).</p><div id="fotos-p" style="margin-top:10px"></div></div>
    <div class="card"><h2>📈 Treinos feitos</h2><div class="lista" id="sess" style="margin-top:10px"><p class="vazio">Carregando…</p></div></div>
    <div class="card"><h2>💬 Dúvidas no assistente</h2><div class="lista" id="duv" style="margin-top:10px"><p class="vazio">Carregando…</p></div></div></div>
    </div>
    <div id="ab-opcoes" class="oculto">
    <div class="card opcoes">
      <a class="op" target="_blank" rel="noopener" href="${zapAluno(a, `Olá, ${primeiroNome(a.nome)}! `)}"><span class="ic zap">💬</span>Conversar no WhatsApp<em>›</em></a>
      <button class="op" id="op-login"><span class="ic">🔑</span>Informações de login<em>›</em></button>
      <div id="login-box" class="oculto"><p id="conv-st" style="font-size:13.5px"></p>
        <p style="font-size:13px;margin-top:4px">E-mail de acesso: <b style="color:var(--txt)">${esc(a.email || 'não cadastrado')}</b>. O aluno recebe o link no WhatsApp, cria a senha e entra em <b style="color:var(--txt)">${esc(location.origin)}/treinos/aluno.html</b>. Esqueceu a senha? Mande um link novo pelo mesmo botão.</p>
        <div class="acoes" style="justify-content:flex-start;margin-top:10px"><button class="btn pri" id="convzap">Enviar acesso pelo WhatsApp</button><button class="btn sec" id="conv">Enviar por e-mail</button></div></div>
      <button class="op" id="ed"><span class="ic">✏️</span>Editar informações do aluno<em>›</em></button>
      <label class="op" style="cursor:pointer"><span class="ic">📹</span><span style="flex:1">Análise de vídeo em teste<small style="display:block;font-size:12px;color:var(--sub);font-weight:500">Libera para este aluno terra, supino, puxador, tríceps pulley e rosca direta (ainda em calibração).</small></span><input type="checkbox" id="tv" ${a.testes_video ? 'checked' : ''} style="width:22px;height:22px"></label>
      <button class="btn pri larg" id="inativa">${inativo ? 'Reativar aluno' : 'Inativar aluno'}</button>
      <button class="link perigo" id="exclui">Excluir aluno</button>
    </div></div></section>`;
  const profile = $('.profile-body');
  const selected = $('.class-list [aria-current]');
  if (selected) selected.parentElement.scrollTop = Math.max(0, selected.offsetTop - 150);
  $('#tv').onchange = async (e) => { await q(sb.from('alunos').update({ testes_video: e.target.checked }).eq('id', id)); a.testes_video = e.target.checked; toast(e.target.checked ? 'Análise de vídeo em teste liberada para ' + primeiroNome(a.nome) + '.' : 'Análise em teste desligada.'); };
  $$('[data-aba]').forEach((b) => b.onclick = () => { $$('[data-aba]').forEach((x) => x.classList.toggle('sel', x === b)); $('#ab-inicio').classList.toggle('oculto', b.dataset.aba !== 'inicio'); $('#ab-opcoes').classList.toggle('oculto', b.dataset.aba !== 'opcoes'); });
  $$('[data-ir]').forEach((l) => l.onclick = (e) => {
    e.preventDefault(); const v = l.dataset.ir;
    if (['rot', 'aer', 'sess', 'ext', 'not'].includes(v)) {
      vistaFicha[id] = v;
      ['rot', 'aer', 'sess', 'ext', 'not'].forEach((k) => $('#c-' + k).classList.toggle('oculto', v !== k));
      $$('[data-ir=rot],[data-ir=aer],[data-ir=sess],[data-ir=ext],[data-ir=not]').forEach((x) => x.classList.toggle('sel', x === l));
    }
    $('#c-' + v).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#op-login').onclick = () => $('#login-box').classList.toggle('oculto');
  cardAvalFicha(a);
  $('#ed').onclick = () => formAluno(a);
  $('#novo-ext').onclick = () => formExtra(a);
  listaExtras(a);
  $('#anot').onchange = async (e) => { await q(sb.from('alunos').update({ anotacoes: e.target.value.trim() || null }).eq('id', id)); salvo(); };
  $('#arq-up').onchange = async (e) => {
    const fs = [...e.target.files]; e.target.value = '';
    for (const f of fs) {
      if (f.size > 20 * 1024 * 1024) { toast(`${f.name}: maior que 20 MB.`); continue; }
      toast(`Enviando ${f.name}…`);
      const limpo = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_');
      const caminho = `${id}/${Date.now()}-${limpo}`;
      const { error } = await sb.storage.from('arquivos').upload(caminho, f, { contentType: f.type || undefined });
      if (error) { toast('Não foi possível enviar ' + f.name + '.'); continue; }
      await q(sb.from('arquivos_aluno').insert({ aluno_id: id, nome: f.name, caminho, tamanho: f.size }));
    }
    toast('Arquivo enviado.'); listaArquivos(id);
  };
  listaArquivos(id);
  $('#inativa').onclick = async () => {
    if (!inativo && !(await confirma(`Inativar ${a.nome}? Ele sai da lista de ativos, do relatório e dos avisos. Os treinos e o histórico ficam guardados e você pode reativar quando quiser.`, 'Inativar'))) return;
    await q(sb.from('alunos').update({ ativo: inativo }).eq('id', id)); toast(inativo ? 'Aluno reativado.' : 'Aluno inativado.'); rota();
  };
  $('#exclui').onclick = async () => {
    if (!(await confirma(`Excluir ${a.nome} para sempre? Isso apaga também as rotinas, os treinos feitos, as avaliações e as dúvidas dele. Não dá para desfazer. Se ele só parou de treinar, use "Inativar aluno".`, 'Excluir para sempre'))) return;
    await q(sb.from('alunos').delete().eq('id', id)); toast('Aluno excluído.'); location.hash = '#/alunos';
  };
  const st = () => { $('#conv-st').textContent = a.convidado_em ? 'Convite enviado em ' + dataBR(a.convidado_em) + '.' : 'Ainda sem convite.'; $('#convzap').textContent = a.convidado_em ? 'Reenviar acesso pelo WhatsApp' : 'Enviar acesso pelo WhatsApp'; };
  st();
  $('#conv').onclick = async () => {
    if (!a.email) return toast('Cadastre o e-mail do aluno em "Editar dados" antes.');
    $('#conv').disabled = true; $('#conv').textContent = 'Enviando…';
    const { data, error } = await sb.functions.invoke('convida-aluno', { body: { aluno_id: id, destino: location.origin + '/treinos/aluno.html' } });
    $('#conv').disabled = false; $('#conv').textContent = 'Enviar por e-mail';
    let erro = data?.erro || null;
    if (error) { try { erro = (await error.context.json()).erro; } catch { erro = error.message; } }
    if (erro) { st(); return toast(/rate limit|security purposes/i.test(erro) ? 'Limite de e-mails atingido. Tente de novo em alguns minutos.' : 'Não enviou: ' + erro); }
    a.convidado_em = new Date().toISOString(); st();
    toast(data?.existente ? 'Esse e-mail já tinha conta: enviamos um link para ele criar uma nova senha.' : 'Convite enviado para ' + a.email + '.');
  };
  $('#convzap').onclick = async () => {
    if (!a.email) return toast('Cadastre o e-mail do aluno em "Editar dados" antes.');
    const b = $('#convzap'); b.disabled = true; b.textContent = 'Gerando link…';
    const { data, error } = await sb.functions.invoke('convida-aluno', { body: { aluno_id: id, destino: location.origin + '/treinos/aluno.html', modo: 'link' } });
    b.disabled = false; st();
    let erro = data?.erro || null;
    if (error) { try { erro = (await error.context.json()).erro; } catch { erro = error.message; } }
    if (erro || !data?.link) return toast('Não gerou o link: ' + (erro || 'tente de novo'));
    a.convidado_em = new Date().toISOString(); st();
    const msg = `Olá, ${a.nome.split(' ')[0]}! Seu acesso ao app de treinos está pronto. Toque no link, crie sua senha e salve o app na tela do celular:
${data.link}

(O link vale por 7 dias e funciona uma vez só.)`;
    try { await navigator.clipboard.writeText(data.link); } catch {}
    const fone = String(a.whatsapp || '').replace(/\D/g, '');
    const zap = fone ? 'https://wa.me/' + (fone.length <= 11 ? '55' + fone : fone) + '?text=' + encodeURIComponent(msg) : 'https://wa.me/?text=' + encodeURIComponent(msg);
    window.open(zap, '_blank');
    toast('Link copiado. Abrimos o WhatsApp com a mensagem pronta.');
  };
  q(sb.from('sessoes').select('id,data,treino_nome,treino_grupo,feitos,total_exercicios,volume_kg,esforco,comentario,conta,duracao_min,recordes,bonus_cargas,sessao_exercicios(exercicio_nome,troca)').eq('aluno_id', id).order('concluida_em', { ascending: false }).limit(30)).then((ss) => {
    if (!profile.isConnected) return;
    $('#sess').innerHTML = ss.map((s) => `<div class="linha" style="cursor:default"><div class="nm"><b>${dataBR(s.data)} · ${esc(s.treino_nome || 'Treino')}${s.treino_grupo ? ' · ' + esc(s.treino_grupo) : ''}</b>
      <small>${s.duracao_min != null ? '🏃 Aeróbico · ' + s.duracao_min + ' min' : `${s.feitos}/${s.total_exercicios} exercícios · ${Math.round(s.volume_kg).toLocaleString('pt-BR')} kg`}${s.esforco != null ? ' · esforço ' + s.esforco + '/10' : ''}${s.comentario ? ' · “' + esc(s.comentario) + '”' : ''}${(s.recordes || []).map((x) => `<br>🏆 Recorde: ${esc(x.nome)} ${x.para > x.de ? x.de + ' → ' + x.para + ' kg' : x.para + ' kg × ' + x.reps_ant + ' → ' + x.reps + ' reps'}`).join('')}${(s.sessao_exercicios || []).filter((x) => x.troca).map((x) => `<br>⇄ ${esc(x.troca.de_nome)} → ${esc(x.exercicio_nome)}${x.troca.motivo ? ' (' + esc(x.troca.motivo) + ')' : ''}`).join('')}</small></div>
      <span class="tag ${s.conta ? 'ok' : ''}">${s.conta ? 'Contou' : 'Incompleto'}</span></div>`).join('') || '<p class="vazio">Nenhum treino registrado ainda.</p>';
  }).catch(() => {});
  q(sb.from('analises_video').select('id,exercicio_nome,variante,criado_em,reps,reps_boas,nota,resumo,foto,visto').eq('aluno_id', id).order('criado_em', { ascending: false }).limit(30)).then(async (av) => {
    const NOTA = { otima: ['Ótima', 'ok'], ajustes: ['Com ajustes', ''], melhorar: ['Precisa melhorar', 'ruim'] };
    const caminhos = av.filter((x) => x.foto).map((x) => x.foto);
    const urls = {};
    if (caminhos.length) { const { data } = await sb.storage.from('analises').createSignedUrls(caminhos, 3600); (data || []).forEach((u) => { if (u.signedUrl) urls[u.path] = u.signedUrl; }); }
    if (!profile.isConnected) return;
    $('#anv').innerHTML = av.map((x) => { const [nt, cl] = NOTA[x.nota] || ['', '']; const ru = (x.resumo?.dicas || []).filter((d) => d.tipo !== 'ok'); return `<div class="linha" style="cursor:default;align-items:flex-start">
      ${x.foto && urls[x.foto] ? `<img src="${esc(urls[x.foto])}" alt="Repetição ${x.resumo?.rep_foto || ''}" data-zoom style="width:84px;height:auto;border-radius:10px;cursor:zoom-in;flex:none">` : ''}
      <div class="nm"><b>${x.visto ? '' : '🆕 '}${dataBR(x.criado_em.slice(0, 10))} · ${esc(x.exercicio_nome)}</b>
      <small>${x.reps_boas} de ${x.reps} repetições boas${x.resumo?.medias?.quadril ? ' · quadril em média ' + x.resumo.medias.quadril + '°' : ''}${ru.map((d) => '<br>' + (d.tipo === 'ruim' ? '🔴 ' : '🟡 ') + esc(d.titulo)).join('')}</small>
      <a class="link" style="display:inline-block;font-size:13px" target="_blank" rel="noopener" href="${zapAluno(a, `Olá, ${primeiroNome(a.nome)}! Vi a análise do seu ${x.exercicio_nome} (${dataBR(x.criado_em.slice(0, 10))}). `)}">Responder no WhatsApp</a></div>
      <span class="tag ${cl}">${nt}</span></div>`; }).join('') || '<p class="vazio">Nenhuma análise ainda. No app, o aluno toca em "📹 Analisar minha série" nos agachamentos.</p>';
    $$('#anv [data-zoom]').forEach((im) => im.onclick = () => { const m = modal(`<img src="${esc(im.src)}" alt="" style="display:block;width:100%;max-height:80vh;object-fit:contain;border-radius:12px"><button class="btn sec larg" data-f>Fechar</button>`); $('[data-f]', m).onclick = () => m.remove(); });
    const novos = av.filter((x) => !x.visto).map((x) => x.id);
    if (novos.length) sb.from('analises_video').update({ visto: true }).in('id', novos).then(() => {});
  }).catch(() => {});
  fotosFicha(a);
  q(sb.from('duvidas').select('pergunta,resposta,dor,criado_em').eq('aluno_id', id).order('criado_em', { ascending: false }).limit(20)).then((dd) => {
    if (!profile.isConnected) return;
    $('#duv').innerHTML = dd.map((d) => `<div class="linha" style="cursor:default"><div class="nm"><b>${d.dor ? '⚠️ ' : ''}${esc(d.pergunta)}</b><small>${dataBR(d.criado_em.slice(0, 10))} · ${esc(d.resposta || '')}</small></div></div>`).join('') || '<p class="vazio">Nenhuma dúvida ainda.</p>';
  }).catch(() => {});
  // ao criar uma rotina nova, oferece arquivar a anterior (o aluno vê só a mais recente ativa)
  const arquivaAntigas = async (nova, tipo = 'musculacao') => {
    const velhas = rots.filter((r) => r.ativa && (r.tipo || 'musculacao') === tipo);
    if (velhas.length && await confirma(`Arquivar a rotina anterior (${velhas.map((r) => r.nome).join(', ')})? Ela vai para "Treinos antigos" e pode ser reativada quando quiser.`, 'Arquivar')) {
      await q(sb.from('rotinas').update({ ativa: false }).in('id', velhas.map((r) => r.id)));
    }
    location.hash = (tipo === 'aerobico' ? '#/aerobico/' : '#/rotina/') + nova;
  };
  $('#nova-aer').onclick = async () => {
    const r = await q(sb.from('rotinas').insert({ aluno_id: id, nome: 'TREINO AERÓBICO', tipo: 'aerobico', inicio: hoje() }).select('id').single());
    await q(sb.from('treinos').insert({ rotina_id: r.id, ordem: 0, nome: 'TREINO AERÓBICO', grupo: 'PÓS-TREINO DE MUSCULAÇÃO' }));
    arquivaAntigas(r.id, 'aerobico');
  };
  ligaLixo();
  $$('[data-arq]').forEach((b) => b.onclick = async () => { const r = rots.find((x) => x.id === b.dataset.arq); await q(sb.from('rotinas').update({ ativa: !r.ativa }).eq('id', r.id)); toast(r.ativa ? 'Rotina arquivada.' : 'Rotina reativada.'); rota(); });
  $('#nova').onclick = async () => {
    const r = await q(sb.from('rotinas').insert({ aluno_id: id, nome: 'Nova rotina', inicio: hoje() }).select('id').single());
    await q(sb.from('treinos').insert({ rotina_id: r.id, ordem: 0, nome: 'Treino 1' }));
    arquivaAntigas(r.id);
  };
  $('#bib').onclick = () => escolheModelo(async (mid) => {
    const nid = await q(sb.rpc('copia_rotina', { p_rotina: mid, p_aluno: id }));
    const tp = (await q(sb.from('rotinas').select('tipo').eq('id', nid).single())).tipo;
    toast('Rotina copiada para ' + a.nome + '.'); arquivaAntigas(nid, tp);
  });
  $('#clona').onclick = () => escolheAluno((outro) => escolheRotinaDe(outro, async (rid) => {
    const nid = await q(sb.rpc('copia_rotina', { p_rotina: rid, p_aluno: id }));
    const tp = (await q(sb.from('rotinas').select('tipo').eq('id', nid).single())).tipo;
    toast('Rotina clonada para ' + a.nome + '. Agora é só ajustar.'); arquivaAntigas(nid, tp);
  }), 'Clonar o treino de qual aluno?', id);
}
// lixeira de rotinas: "Excluir" manda para Excluídas; dá para restaurar ou apagar de vez
const lixoHtml = (l) => !l.length ? '' : `<details class="antigos"><summary>🗑 Excluídas · ${l.length}</summary><div class="lista">${l.map((r) => `<div class="rot-l"><div class="linha" style="cursor:default"><div class="nm"><b>${r.tipo === 'aerobico' ? '🏃 ' : ''}${esc(r.nome)}</b><small>Excluída em ${dataBR(r.excluida_em.slice(0, 10))}</small></div></div><button class="btn sec peq" data-rest="${r.id}">Restaurar</button><button class="btn sec peq perigo-t" data-apaga="${r.id}">Apagar de vez</button></div>`).join('')}</div></details>`;
function ligaLixo() {
  $$('[data-rest]').forEach((b) => b.onclick = async () => { await q(sb.from('rotinas').update({ excluida_em: null }).eq('id', b.dataset.rest)); toast('Rotina restaurada (fica arquivada; reative se quiser que o aluno veja).'); rota(); });
  $$('[data-apaga]').forEach((b) => b.onclick = async () => { if (!await confirma('Apagar esta rotina para sempre? Não dá para desfazer.', 'Apagar de vez')) return; await q(sb.from('rotinas').delete().eq('id', b.dataset.apaga)); toast('Rotina apagada.'); rota(); });
}
async function mandaLixo(id) {
  if (!await confirma('Excluir esta rotina? Ela vai para "Excluídas" e pode ser restaurada depois.', 'Excluir')) return false;
  await q(sb.from('rotinas').update({ excluida_em: new Date().toISOString(), ativa: false }).eq('id', id)); toast('Rotina movida para Excluídas.'); return true;
}
// ---------------- arquivos do aluno ----------------
const tamTxt = (b) => (b >= 1048576 ? (b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
async function listaArquivos(id) {
  const l = await q(sb.from('arquivos_aluno').select('*').eq('aluno_id', id).order('criado_em', { ascending: false }));
  const el = $('#arqs'); if (!el || location.hash.split('/').at(-1) !== id) return;
  el.innerHTML = l.map((x) => `<div class="rot-l"><button class="linha" data-arq-ab="${x.id}"><div class="nm"><b>📄 ${esc(x.nome)}</b><small>${dataBR(x.criado_em.slice(0, 10))}${x.tamanho ? ' · ' + tamTxt(x.tamanho) : ''}</small></div></button><button class="btn sec peq perigo-t" data-arq-x="${x.id}">✕</button></div>`).join('') || '<p class="vazio">Nenhum arquivo.</p>';
  $$('[data-arq-ab]', el).forEach((b) => b.onclick = async () => {
    const x = l.find((y) => y.id === b.dataset.arqAb);
    const { data } = await sb.storage.from('arquivos').createSignedUrl(x.caminho, 600);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener'); else toast('Não foi possível abrir.');
  });
  $$('[data-arq-x]', el).forEach((b) => b.onclick = async () => {
    const x = l.find((y) => y.id === b.dataset.arqX);
    if (!await confirma(`Excluir o arquivo "${x.nome}"? O aluno deixa de ver.`)) return;
    await sb.storage.from('arquivos').remove([x.caminho]); await q(sb.from('arquivos_aluno').delete().eq('id', x.id)); toast('Arquivo excluído.'); listaArquivos(id);
  });
}
// ---------------- treinos extras (avulsos, por dia) ----------------
async function listaExtras(a) {
  const l = await q(sb.from('treinos_extras').select('*').eq('aluno_id', a.id).order('data', { ascending: false }).limit(60));
  const h = hoje(), el = $('#exts'); if (!el || location.hash.split('/').at(-1) !== a.id) return;
  el.innerHTML = l.map((x) => `<div class="rot-l"><div class="linha" style="cursor:default"><div class="nm"><b>${esc(x.nome)}</b><small>${x.data === h ? 'Hoje' : dataBR(x.data)}${x.instrucoes ? ' · ' + esc(x.instrucoes.slice(0, 70)) + (x.instrucoes.length > 70 ? '…' : '') : ''}${x.video_url ? ' · 🎬 vídeo' : ''}</small></div>
    <span class="tag ${x.feito_em ? 'ok' : x.data < h ? 'ruim' : ''}">${x.feito_em ? 'Feito ✓' : x.data < h ? 'Não feito' : x.data === h ? 'Hoje' : 'Agendado'}</span></div>
    <a class="btn sec peq" target="_blank" rel="noopener" href="${zapAluno(a, `Olá, ${primeiroNome(a.nome)}! ${x.data === h ? 'Hoje' : 'Dia ' + dataBR(x.data)} tem treino extra no app: ${x.nome}. Abra o app para ver.`)}" title="Avisar no WhatsApp">💬</a>
    <button class="btn sec peq" data-ext-ed="${x.id}">Editar</button><button class="btn sec peq perigo-t" data-ext-x="${x.id}">✕</button></div>`).join('') || '<p class="vazio">Nenhum treino extra.</p>';
  $$('[data-ext-ed]', el).forEach((b) => b.onclick = () => formExtra(a, l.find((x) => x.id === b.dataset.extEd)));
  $$('[data-ext-x]', el).forEach((b) => b.onclick = async () => { if (!await confirma('Excluir este treino extra?')) return; await q(sb.from('treinos_extras').delete().eq('id', b.dataset.extX)); toast('Treino extra excluído.'); listaExtras(a); });
}
async function formExtra(a, x = null) {
  const m = modal(`<h2>${x ? 'Editar treino extra' : 'Novo treino extra'}</h2>
    <div class="grade" style="margin-top:10px"><label>Data<input type="date" id="ex-data" value="${x?.data || hoje()}"></label><label>Nome<input id="ex-nome" maxlength="80" value="${esc(x?.nome || '')}" placeholder="Ex.: Treino em casa: pernas"></label></div>
    <label>Instruções <small id="ex-cont" style="color:var(--sub)"></small><textarea id="ex-inst" rows="5" maxlength="400" placeholder="Ex.: 4 voltas: 15 agachamentos, 10 flexões, 20 polichinelos. Descanso 1 min entre voltas.">${esc(x?.instrucoes || '')}</textarea></label>
    <label>Link do vídeo no YouTube (opcional)<input id="ex-yt" value="${esc(x?.video_url || '')}" placeholder="https://youtu.be/…"></label>
    ${x ? '' : `<details class="antigos" style="margin-top:10px"><summary>Enviar também para outros alunos</summary><input id="ex-busca" placeholder="Procurar aluno" style="margin:8px 0"><div class="lista rolagem" id="ex-alunos" style="max-height:220px"><p class="vazio">Carregando…</p></div></details>`}
    <div class="acoes"><button class="btn sec" data-n>Cancelar</button><button class="btn pri" data-s>Salvar</button></div>`, 'largo');
  const cont = () => { $('#ex-cont', m).textContent = `(${$('#ex-inst', m).value.length}/400)`; };
  $('#ex-inst', m).oninput = cont; cont();
  $('[data-n]', m).onclick = () => m.remove();
  if (!x) q(sb.from('alunos').select('id,nome').neq('ativo', false).neq('id', a.id).order('nome')).then((t) => {
    const desenha = () => { const b = $('#ex-busca', m).value.trim().toLowerCase(); $$('#ex-alunos label', m).forEach((l) => l.classList.toggle('oculto', !!b && !l.textContent.toLowerCase().includes(b))); };
    $('#ex-alunos', m).innerHTML = t.map((o) => `<label class="chk"><input type="checkbox" value="${o.id}"> ${esc(o.nome)}</label>`).join('') || '<p class="vazio">Nenhum outro aluno ativo.</p>';
    $('#ex-busca', m).oninput = desenha;
  });
  $('[data-s]', m).onclick = async (e) => {
    const data = $('#ex-data', m).value, nome = $('#ex-nome', m).value.trim(), inst = $('#ex-inst', m).value.trim(), yt = $('#ex-yt', m).value.trim();
    if (!data || !nome) return toast('Preencha a data e o nome.');
    if (yt && !ytId(yt)) return toast('Link do YouTube não reconhecido.');
    e.target.disabled = true;
    const v = { data, nome, instrucoes: inst || null, video_url: yt || null };
    if (x) await q(sb.from('treinos_extras').update(v).eq('id', x.id));
    else {
      const ids = [a.id, ...$$('#ex-alunos input:checked', m).map((c) => c.value)];
      await q(sb.from('treinos_extras').insert(ids.map((aluno_id) => ({ ...v, aluno_id }))));
      toast(ids.length > 1 ? `Treino extra enviado para ${ids.length} alunos.` : 'Treino extra criado.');
    }
    m.remove(); listaExtras(a);
  };
}
const linhaRotAluno = (r) => `<div class="rot-l">${linhaRotina(r, false)}<button class="btn sec peq" data-arq="${r.id}">${r.ativa ? 'Arquivar' : 'Reativar'}</button></div>`;
async function escolheRotinaDe(aid, cb) {
  const rs = await q(sb.from('rotinas').select('id,nome,objetivo,nivel,inicio,fim,ativa,tipo,treinos(id),alunos(nome)').eq('aluno_id', aid).is('excluida_em', null).order('ativa', { ascending: false }).order('criado_em', { ascending: false }));
  const m = modal(`<h2>Qual rotina clonar?</h2><p style="margin-top:4px">${esc(rs[0]?.alunos?.nome || '')}</p><div class="lista rolagem" style="margin-top:10px">${rs.map((r) => `<button class="linha" data-id="${r.id}"><div class="nm"><b>${esc(r.nome)}</b><small>${esc([r.objetivo, r.nivel].filter(Boolean).join(' | '))}${r.inicio ? ' · desde ' + dataBR(r.inicio) : ''}</small></div><span class="tag">${r.treinos.length} treinos</span><span class="tag ${r.ativa ? 'ok' : ''}">${r.ativa ? 'Ativa' : 'Arquivada'}</span></button>`).join('') || '<p class="vazio">Esse aluno ainda não tem rotinas.</p>'}</div><div class="acoes"><button class="btn sec" data-n>Cancelar</button></div>`, 'largo');
  $('[data-n]', m).onclick = () => m.remove();
  $$('[data-id]', m).forEach((b) => b.onclick = async () => { m.remove(); await cb(b.dataset.id); });
}
async function escolheModelo(cb) {
  const [ps, rs] = await Promise.all([
    q(sb.from('pastas').select('id,nome').order('ordem').order('nome')),
    q(sb.from('rotinas').select('id,nome,objetivo,nivel,pasta_id,tipo,excluida_em,treinos(id)').is('aluno_id', null).order('nome')),
  ]);
  const grupo = (pid, nome) => {
    const l = rs.filter((r) => !r.excluida_em && (r.pasta_id || null) === pid);
    return l.length ? `<h3>${esc(nome)}</h3>` + l.map((r) => `<button class="linha" data-id="${r.id}"><div class="nm"><b>${esc(r.nome)}</b><small>${esc([r.objetivo, r.nivel].filter(Boolean).join(' | '))}</small></div><span class="tag">${r.tipo === 'aerobico' ? 'Aeróbico · ' : ''}${r.treinos.length} treinos</span></button>`).join('') : '';
  };
  const html = ps.map((p) => grupo(p.id, '📁 ' + p.nome)).join('') + grupo(null, 'Sem pasta');
  const m = modal(`<h2>Escolha um modelo da biblioteca</h2><div class="lista rolagem" style="margin-top:6px">${html || '<p class="vazio">A biblioteca ainda não tem rotinas. Crie em "Biblioteca de treinos".</p>'}</div><div class="acoes"><button class="btn sec" data-n>Fechar</button></div>`, 'largo');
  $('[data-n]', m).onclick = () => m.remove();
  $$('[data-id]', m).forEach((b) => b.onclick = async () => { m.remove(); await cb(b.dataset.id); });
}

// ---------------- rotina ----------------
const OBJETIVOS = ['Hipertrofia', 'Redução de gordura', 'Redução de gordura/hipertrofia', 'Definição muscular', 'Condicionamento físico', 'Qualidade de vida'];
const NIVEIS = ['Adaptação', 'Iniciante', 'Intermediário', 'Avançado'];
const DIAS_S = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
// select com as opções fixas; valor antigo digitado à mão continua aparecendo
const opcoes = (lista, v) => ['<option value="">Selecione</option>', ...(v && !lista.includes(v) ? [v] : []), ...lista].map((o) => o.startsWith('<') ? o : `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('');
async function telaRotina(id) {
  const tp = await q(sb.from('rotinas').select('tipo,aluno_id').eq('id', id).single());
  if (tp.tipo === 'aerobico') return telaAerobico(id);
  if (tp.aluno_id) vistaFicha[tp.aluno_id] = 'rot';
  const [r, ts] = await Promise.all([
    q(sb.from('rotinas').select('*, alunos(id,nome)').eq('id', id).single()),
    q(sb.from('treinos').select('id,ordem,nome,grupo,dias,treino_exercicios(id)').eq('rotina_id', id).order('ordem')),
  ]);
  const doAluno = !!r.aluno_id;
  main.innerHTML = `${doAluno ? `<a class="voltar" href="#/aluno/${r.aluno_id}">‹ ${esc(r.alunos?.nome || 'Aluno')}</a>` : `<a class="voltar" href="#/rotinas${r.pasta_id ? '/' + r.pasta_id : ''}">‹ ${r.pasta_id ? 'Voltar para a pasta' : 'Biblioteca de treinos'}</a>`}
    <div class="card"><div class="grade">
      <label>Nome da rotina<input data-c="nome" value="${esc(r.nome)}"></label>
      <label>Objetivo<select data-c="objetivo">${opcoes(OBJETIVOS, r.objetivo)}</select></label>
      <label>Dificuldade<select data-c="nivel">${opcoes(NIVEIS, r.nivel)}</select></label>
      <label>Tipo dos treinos<select id="sel-modo"><option value="sequencia" ${r.modo !== 'semana' ? 'selected' : ''}>Numérico (Treino 1, 2, 3… em sequência)</option><option value="semana" ${r.modo === 'semana' ? 'selected' : ''}>Dia da semana</option></select></label>
      ${doAluno ? `<label>Início<input type="date" data-c="inicio" value="${r.inicio || ''}"></label><label>Vence em<input type="date" data-c="fim" value="${r.fim || ''}"></label>` : '<label>Pasta<select data-c="pasta_id" id="sel-pasta"></select></label>'}
    </div>
    <label>Orientações gerais (o aluno vê no topo da rotina)<textarea data-c="orientacoes">${esc(r.orientacoes || '')}</textarea></label>
    ${doAluno ? `<label class="chk" style="margin-top:12px"><input type="checkbox" data-c="ativa" ${r.ativa ? 'checked' : ''}> Rotina ativa (o aluno vê no app). Desmarque para arquivar.</label>` : ''}
    <label class="chk" style="margin-top:8px"><input type="checkbox" data-c="ocultar_vencida" ${r.ocultar_vencida !== false ? 'checked' : ''}> Retirar a rotina da tela do aluno quando ela vencer</label>
    <label class="chk" style="margin-top:8px"><input type="checkbox" data-c="ocultar_antes" ${r.ocultar_antes ? 'checked' : ''}> Não exibir essa rotina para o aluno antes da data de início</label></div>
    <div class="card"><div class="cab"><h2>Treinos</h2><p style="font-size:13px">${r.modo === 'semana' ? 'Marque em que dias da semana o aluno faz cada treino. Dia sem treino marcado = descanso (ele ainda pode escolher um treino).' : 'O aluno faz em sequência: 1 → 2 → 3… e recomeça.'}</p><div class="acoes"><button class="btn pri" id="add">+ Adicionar treino</button></div></div>
    <div class="lista" id="ts"></div></div>
    <div class="rodape"><button class="btn sec" id="pdf">📄 Baixar treino (PDF)</button><button class="btn sec" id="modelo">Salvar cópia na biblioteca</button><button class="btn sec" id="enviar">Enviar cópia para um aluno</button><button class="btn perigo" id="del" style="margin-left:auto">Excluir rotina</button></div>`;
  if (!doAluno) {
    const ps = await q(sb.from('pastas').select('id,nome').order('nome'));
    $('#sel-pasta').innerHTML = '<option value="">Sem pasta</option>' + ps.map((p) => `<option value="${p.id}" ${p.id === r.pasta_id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('');
  }
  autoSalva('rotinas', id);
  $('#sel-modo').onchange = async (e) => { await q(sb.from('rotinas').update({ modo: e.target.value }).eq('id', id)); salvo(); rota(); };
  const semana = r.modo === 'semana';
  const desenha = () => {
    $('#ts').innerHTML = ts.map((t, i) => `<div class="linha" style="flex-wrap:wrap"><a class="nm" href="#/treino/${t.id}"><b>${esc(t.nome)}</b><small>${esc(t.grupo || 'Sem grupo muscular')} · ${t.treino_exercicios.length} exercício${t.treino_exercicios.length === 1 ? '' : 's'}</small></a>
      <div class="mini"><button data-s="${i}" data-d="-1" ${i ? '' : 'disabled'} title="Subir">↑</button><button data-s="${i}" data-d="1" ${i < ts.length - 1 ? '' : 'disabled'} title="Descer">↓</button><button data-cl="${i}" title="Clonar treino">⧉</button><button class="x" data-x="${i}" title="Excluir">✕</button></div>
      ${semana ? `<div class="dias-s">${DIAS_S.map((d, k) => `<button class="${(t.dias || []).includes(k + 1) ? 'sel' : ''}" data-dia="${i}" data-k="${k + 1}">${d}</button>`).join('')}</div>` : ''}</div>`).join('') || '<p class="vazio">Nenhum treino.</p>';
    $$('[data-dia]').forEach((b) => b.onclick = async () => {
      const t = ts[+b.dataset.dia], k = +b.dataset.k, tem = (t.dias || []).includes(k);
      const outro = !tem && ts.find((x) => x !== t && (x.dias || []).includes(k));
      if (outro) { outro.dias = outro.dias.filter((x) => x !== k); await q(sb.from('treinos').update({ dias: outro.dias }).eq('id', outro.id)); }
      t.dias = tem ? t.dias.filter((x) => x !== k) : [...(t.dias || []), k].sort();
      await q(sb.from('treinos').update({ dias: t.dias }).eq('id', t.id)); desenha(); salvo();
    });
    $$('[data-cl]').forEach((b) => b.onclick = async () => {
      const t = ts[+b.dataset.cl];
      const nome = await pergunta('Nome do treino clonado', t.nome + ' (cópia)'); if (!nome) return;
      await q(sb.rpc('copia_treino', { p_origem: t.id, p_rotina: id, p_nome: nome })); toast('Treino clonado.'); rota();
    });
    $$('[data-s]').forEach((b) => b.onclick = async () => { const i = +b.dataset.s, j = i + +b.dataset.d; [ts[i], ts[j]] = [ts[j], ts[i]]; desenha(); await reordena('treinos', ts); salvo(); });
    $$('[data-x]').forEach((b) => b.onclick = async () => {
      const i = +b.dataset.x, t = ts[i];
      if (!await confirma(`Excluir "${t.nome}" e todos os exercícios dele?`)) return;
      await q(sb.from('treinos').delete().eq('id', t.id)); ts.splice(i, 1); desenha(); await reordena('treinos', ts); salvo();
    });
  };
  desenha();
  $('#add').onclick = () => novoTreino(id, ts.length);
  $('#pdf').onclick = () => baixaPdf(id);
  $('#modelo').onclick = async () => { await q(sb.rpc('copia_rotina', { p_rotina: id, p_aluno: null })); toast('Cópia salva na Biblioteca de treinos (Sem pasta).'); };
  $('#enviar').onclick = () => escolheAluno(async (aid) => { const n = await q(sb.rpc('copia_rotina', { p_rotina: id, p_aluno: aid })); toast('Rotina enviada.'); location.hash = '#/rotina/' + n; });
  $('#del').onclick = async () => {
    if (!await mandaLixo(id)) return;
    location.hash = doAluno ? '#/aluno/' + r.aluno_id : '#/rotinas';
  };
}

async function novoTreino(rotinaId, n) {
  const [daqui, outros] = await Promise.all([
    q(sb.from('treinos').select('id,nome,grupo').eq('rotina_id', rotinaId).order('ordem')),
    q(sb.from('treinos').select('id,nome,grupo,rotinas!inner(id,nome,aluno_id)').is('rotinas.aluno_id', null).order('nome').limit(400)),
  ]);
  const op = (t, extra = '') => `<option value="${t.id}">${esc(t.nome)}${t.grupo ? ' · ' + esc(t.grupo) : ''}${extra}</option>`;
  const m = modal(`<h2>Adicionar treino</h2>
    <label>Treino<input value="${n + 1}" disabled></label>
    <label>Nome<input id="nt-nome" value="Treino ${n + 1}"></label>
    <label>Copiar de (opcional)<select id="nt-de"><option value="">Começar em branco</option>
      ${daqui.length ? `<optgroup label="Desta rotina">${daqui.map((t) => op(t)).join('')}</optgroup>` : ''}
      ${outros.filter((t) => t.rotinas.id !== rotinaId).length ? `<optgroup label="Biblioteca de treinos">${outros.filter((t) => t.rotinas.id !== rotinaId).map((t) => op(t, ' (' + esc(t.rotinas.nome) + ')')).join('')}</optgroup>` : ''}
    </select></label>
    <p class="dica">Copiando, o treino novo já vem com todos os exercícios, séries e métodos. Depois é só ajustar.</p>
    <div class="acoes"><button class="btn sec" data-n>Cancelar</button><button class="btn pri" data-s>Salvar</button></div>`);
  $('[data-n]', m).onclick = () => m.remove();
  $('#nt-de', m).onchange = (e) => { const t = [...daqui, ...outros].find((x) => x.id === e.target.value); if (t && /^Treino \d+$/.test($('#nt-nome', m).value)) $('#nt-nome', m).value = t.nome; };
  $('[data-s]', m).onclick = async () => {
    const nome = $('#nt-nome', m).value.trim() || 'Treino ' + (n + 1), de = $('#nt-de', m).value;
    const tid = de ? await q(sb.rpc('copia_treino', { p_origem: de, p_rotina: rotinaId, p_nome: nome }))
      : (await q(sb.from('treinos').insert({ rotina_id: rotinaId, ordem: n, nome }).select('id').single())).id;
    m.remove(); location.hash = '#/treino/' + tid;
  };
}

// PDF do treino: abre uma página pronta para imprimir / salvar em PDF
async function baixaPdf(rotinaId) {
  const w = window.open('', '_blank');
  if (!w) return toast('O navegador bloqueou a janela. Libere pop-ups para este site.');
  w.document.write('<p style="font-family:sans-serif;padding:20px">Gerando o PDF…</p>');
  const r = await q(sb.from('rotinas').select('nome,objetivo,nivel,orientacoes,inicio,fim,alunos(nome),treinos(id,ordem,nome,grupo,orientacoes,treino_exercicios(ordem,combinado,linhas,series,carga,intervalo,metodo,observacao,exercicios(nome)))').eq('id', rotinaId).single());
  const ts = (r.treinos || []).sort((a, b) => a.ordem - b.ordem);
  const lin = (l) => `${esc(repsTxt(l.reps) || '—')}${l.carga ? ' · ' + esc(l.carga) + (/^\d+([.,]\d+)?$/.test(l.carga) ? ' kg' : '') : ''}${l.intervalo ? ' · ' + esc(l.intervalo) : ''}`;
  const corpo = ts.map((t) => {
    const its = (t.treino_exercicios || []).sort((a, b) => a.ordem - b.ordem);
    return `<section><h2>${esc(t.nome)}${t.grupo ? ' · <span>' + esc(t.grupo) + '</span>' : ''}</h2>${t.orientacoes ? `<p class="or">${esc(t.orientacoes)}</p>` : ''}
      <table><thead><tr><th>#</th><th>Exercício</th><th>Séries</th></tr></thead><tbody>${its.map((it, i) => `<tr class="${i && its[i - 1].combinado ? 'cb' : ''}"><td>${i + 1}</td><td><b>${esc(it.exercicios?.nome || '')}</b>${it.combinado ? '<small> · combinado com o próximo</small>' : ''}${it.metodo ? `<div class="mt">${esc(it.metodo)}</div>` : ''}${it.observacao ? `<div class="mt">Obs.: ${esc(it.observacao)}</div>` : ''}</td><td>${linhasDe(it).map((l, j) => `${j + 1}ª: ${lin(l)}`).join('<br>')}</td></tr>`).join('')}</tbody></table></section>`;
  }).join('');
  w.document.open();
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc((r.alunos?.nome ? r.alunos.nome + ' - ' : '') + r.nome)}</title>
  <style>body{font-family:Arial,Helvetica,sans-serif;color:#16202c;margin:28px;font-size:12.5px}header{border-bottom:3px solid #0f2a47;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-end}
  h1{font-size:20px;margin:0}header p{margin:3px 0 0;color:#555}.marca{font-weight:800;color:#0f2a47;font-size:14px}h2{font-size:15px;margin:18px 0 6px;color:#0f2a47}h2 span{font-weight:400;color:#555}
  .or{background:#f2f4f7;padding:8px 10px;border-radius:6px;margin:0 0 6px;white-space:pre-line}table{width:100%;border-collapse:collapse}th{text-align:left;background:#0f2a47;color:#fff;padding:6px 8px;font-size:11.5px}
  td{padding:7px 8px;border-bottom:1px solid #dde3ea;vertical-align:top}td:first-child{width:22px;color:#777}td:last-child{width:34%;white-space:nowrap}tr.cb td{border-top:0}.mt{color:#555;font-size:11.5px;margin-top:3px;white-space:pre-line}small{color:#777}
  section{break-inside:avoid-page}@media print{body{margin:12mm}}</style></head><body>
  <header><div><h1>${esc(r.nome)}</h1><p>${esc([r.alunos?.nome, r.objetivo, r.nivel].filter(Boolean).join(' · '))}${r.inicio ? ' · desde ' + dataBR(r.inicio) : ''}${r.fim ? ' até ' + dataBR(r.fim) : ''}</p></div><div class="marca">${esc(APP_NOME)}</div></header>
  ${r.orientacoes ? `<p class="or">${esc(r.orientacoes)}</p>` : ''}${corpo || '<p>Sem treinos.</p>'}
  <script>setTimeout(function(){window.print()},400)<\/script></body></html>`);
  w.document.close();
}

// Evolução de cargas: maior carga de cada dia, por exercício deste treino
async function evolucaoCargas(t, itens) {
  const alunoId = t.rotinas.aluno_id, ids = [...new Set(itens.map((it) => it.exercicio_id))];
  const m = modal('<h2>Evolução de cargas</h2><p>Carregando…</p>', 'largo');
  const rows = ids.length ? await q(sb.from('sessao_exercicios').select('exercicio_id,exercicio_nome,series,sessoes!inner(data,aluno_id)').eq('sessoes.aluno_id', alunoId).in('exercicio_id', ids).limit(2000)) : [];
  const por = {};
  rows.forEach((x) => {
    const cs = (x.series || []).filter((z) => z.feita && z.carga != null && !isNaN(parseFloat(String(z.carga).replace(',', '.'))));
    if (!cs.length) return;
    const mx = cs.reduce((a, z) => (parseFloat(String(z.carga).replace(',', '.')) > parseFloat(String(a.carga).replace(',', '.')) ? z : a));
    const d = x.sessoes.data, v = parseFloat(String(mx.carga).replace(',', '.'));
    const l = (por[x.exercicio_id] ||= {}); if (!l[d] || l[d].v < v) l[d] = { v, reps: mx.reps };
  });
  const graf = (pts) => { if (pts.length < 2) return ''; const vs = pts.map((p) => p.v), mn = Math.min(...vs), mxv = Math.max(...vs), W = 220, H = 48;
    const xy = pts.map((p, i) => `${(i / (pts.length - 1)) * W},${H - 4 - (mxv === mn ? 20 : ((p.v - mn) / (mxv - mn)) * (H - 8))}`).join(' ');
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><polyline points="${xy}" fill="none" stroke="#1a73e8" stroke-width="2.5" stroke-linejoin="round"/></svg>`; };
  const corpo = itens.map((it) => {
    const pts = Object.entries(por[it.exercicio_id] || {}).sort((a, b) => a[0].localeCompare(b[0])).map(([d, o]) => ({ d, ...o }));
    if (!pts.length) return `<div class="evo"><div><b>${esc(it.exercicios.nome)}</b><small>Ainda sem registro de carga.</small></div></div>`;
    const ini = pts[0], fim = pts[pts.length - 1], dif = fim.v - ini.v;
    return `<div class="evo"><div><b>${esc(it.exercicios.nome)}</b><small>${pts.length} treino${pts.length === 1 ? '' : 's'} · ${dataBR(ini.d)} → ${dataBR(fim.d)}</small></div>${graf(pts)}
      <div class="evo-n"><b>${fim.v.toLocaleString('pt-BR')} kg</b><small class="${dif > 0 ? 'sobe' : dif < 0 ? 'desce' : ''}">${dif > 0 ? '▲ +' : dif < 0 ? '▼ ' : ''}${dif ? dif.toLocaleString('pt-BR') + ' kg' : 'igual'}</small></div></div>`;
  }).join('');
  m.querySelector('.modal').innerHTML = `<h2>Evolução de cargas</h2><p style="margin-top:4px">Maior carga feita em cada treino. Só você vê esta tela.</p>
    ${rows.length ? corpo : '<div class="card" style="text-align:center"><p>📈</p><p>Quando o seu aluno finalizar um treino, o progresso vai aparecer aqui.</p></div>'}
    <div class="acoes"><button class="btn sec" data-n>Fechar</button></div>`;
  $('[data-n]', m).onclick = () => m.remove();
}

// ---------------- treino ----------------
function grupos(itens) { // junta exercícios combinados (bi-set)
  const g = []; itens.forEach((it, i) => { if (i && itens[i - 1].combinado) g[g.length - 1].push([it, i]); else g.push([[it, i]]); }); return g;
}
const nomeCombo = (n) => (n === 2 ? 'Bi-set' : n === 3 ? 'Tri-set' : 'Circuito') + ' · alterne esses exercícios';

async function telaTreino(id) {
  const t = await q(sb.from('treinos').select('*, rotinas(id,nome,aluno_id,orientacoes,alunos(nome))').eq('id', id).single());
  const [irmaos, itens] = await Promise.all([
    q(sb.from('treinos').select('id,ordem,nome').eq('rotina_id', t.rotina_id).order('ordem')),
    q(sb.from('treino_exercicios').select(SEL_ITEM).eq('treino_id', id).order('ordem')),
  ]);
  const k = irmaos.findIndex((x) => x.id === id), ant = irmaos[k - 1], prox = irmaos[k + 1];
  main.innerHTML = `<a class="voltar" href="#/rotina/${t.rotina_id}">‹ ${esc(t.rotinas.nome)}${t.rotinas.alunos ? ' · ' + esc(t.rotinas.alunos.nome) : ''}</a>
    <div class="duas"><div>
      <div class="acoes-t">
        <button id="pdf"><span>📄</span>Baixar treino</button><button id="ver"><span>👁</span>Visão do aluno</button>
        ${t.rotinas.aluno_id ? '<button id="evo"><span>📈</span>Evolução de cargas</button>' : ''}
      </div>
      <div class="card">
        <div class="navt">${ant ? `<a href="#/treino/${ant.id}">‹ Anterior</a>` : '<span></span>'}<b id="tit">${esc(t.nome)}</b>${prox ? `<a href="#/treino/${prox.id}">Próximo ›</a>` : '<a href="#" id="add-t">+ Adicionar treino</a>'}</div>
        <div class="grade"><label>Nome<input data-c="nome" value="${esc(t.nome)}"></label><label>Grupo muscular<input data-c="grupo" value="${esc(t.grupo || '')}" placeholder="Ex.: COSTAS/TRAPÉZIO/ABD"></label></div>
        <label>Orientações deste treino<textarea data-c="orientacoes" style="min-height:50px">${esc(t.orientacoes || '')}</textarea></label>
      </div>
      <div class="barra duas-b" id="barra-t"></div>
      <div class="cab" style="margin:6px 0 0"><b style="font-size:14px">${esc(t.nome)}${t.grupo ? ' · ' + esc(t.grupo) : ''}</b><button class="link" id="exp" style="margin-left:auto">Expandir todos ▾</button></div>
      <div id="itens"></div>
      ${prox ? `<div class="rodape"><a class="btn sec" href="#/treino/${prox.id}" style="margin-left:auto">Próximo: ${esc(prox.nome)} ›</a></div>` : ''}
    </div><aside class="card resumo" id="resumo" style="margin-top:0"></aside></div>`;
  autoSalva('treinos', id);
  $('[data-c="nome"]').addEventListener('input', (e) => { $('#tit').textContent = e.target.value; });

  const abertos = new Set();
  const resumo = () => {
    const g = {}; let tot = 0, vol = 0;
    itens.forEach((it) => { const l = linhasDe(it), n = l.length; tot += n; const c = it.exercicios.grupo_muscular || 'Outros'; g[c] = (g[c] || 0) + n;
      l.forEach((x) => { const r = parseFloat(String(x.reps || '').match(/\d+/)?.[0]), c2 = parseFloat(String(x.carga || '').replace(',', '.')); if (r && c2) vol += r * c2; }); });
    $('#resumo').innerHTML = `<h2>Resumo do treino</h2>
      <div class="kpi"><b>${itens.length}</b><small>exercícios</small></div>
      <div class="kpi"><b>${tot || '—'}</b><small>séries prescritas</small></div>
      <div class="kpi"><b>${vol ? Math.round(vol).toLocaleString('pt-BR') + ' kg' : '—'}</b><small>volume de carga prescrito${vol ? '' : ' (preencha a carga em kg)'}</small></div>
      <h3>Séries por grupo muscular</h3>${Object.entries(g).filter(([, v]) => v).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="lin"><span>${esc(c)}</span><b>${v}</b></div>`).join('') || '<p>—</p>'}
      <p class="dica">Cada linha do exercício é uma série. Use "Adicionar preset" e "Replicar séries" para montar mais rápido.</p>`;
  };
  const resumoItem = (it) => { const l = linhasDe(it), rs = l.map((x) => x.reps).filter(Boolean); return `${l.length} série${l.length === 1 ? '' : 's'}${rs.length ? ' · ' + rs.join('-') : it.series && !/^\d+\s*x?$/i.test(it.series.trim()) ? ' · ' + it.series : ' · repetições a definir'}${l[0]?.intervalo ? ' · ' + l[0].intervalo : ''}${it.metodo ? ' · ' + it.metodo.split(':')[0].slice(0, 40) : ''}`; };
  const itemHtml = (it, i) => { const ab = abertos.has(it.id), meio = !!it.combinado; return `<div class="item ${ab ? 'aberto' : 'fechado'} ${sel.has(it.id) ? 'marcado' : ''}" data-i="${i}">
    <div class="ihead"><span class="alca" data-drag title="Arraste para mudar a ordem">≡</span><input type="checkbox" class="selx" data-sel ${sel.has(it.id) ? 'checked' : ''} title="Selecionar para combinar ou excluir">${ab ? thumb(it.video_url || it.exercicios.video_url) : ''}<div class="nm" data-tg><b><span class="num">${i + 1}</span>${esc(it.exercicios.nome)}</b><small>${ab ? esc(it.exercicios.grupo_muscular || '') : esc(resumoItem(it))}</small>${(it.alternativos || []).length ? `<small class="alt-l">🔁 Alternativo: ${it.alternativos.map((x, k) => `${esc(x.nome)}${ab ? ` <button class="alt-x" data-altx="${k}" title="Tirar">✕</button>` : ''}`).join(' · ')}</small>` : ''}</div>
      <div class="mini"><button data-menu title="Opções">⋯</button><button data-tg title="${ab ? 'Fechar' : 'Abrir'}">${ab ? '▴' : '▾'}</button></div></div>
    ${ab ? `<div class="lin-tit"><span>Série</span><span>Repetições</span><span>Carga</span><span>Intervalo</span><span></span></div>
    ${linhasDe(it).map((l, j) => `<div class="lin" data-j="${j}"><span>${j + 1}ª</span><input data-l="reps" value="${esc(l.reps || '')}" placeholder="12"><input data-l="carga" value="${esc(l.carga || '')}" placeholder="kg">${meio ? '<span class="sem-int" title="No bi-set o intervalo fica no último exercício">—</span>' : `<input data-l="intervalo" value="${esc(l.intervalo || '')}" placeholder="60s">`}<button class="x" data-lx title="Tirar série">✕</button></div>`).join('')}
    <div class="lin-acoes"><button class="btn sec peq" data-ladd>+ Adicionar série</button><button class="btn sec peq" data-rep>Replicar séries</button><button class="btn sec peq" data-preset>Adicionar preset</button><button class="btn sec peq" data-salvap>Salvar como preset</button></div>
    ${meio ? '<p class="dica">Bi-set: sem descanso entre os exercícios. Intervalo, método e observação ficam no último exercício do bloco.</p>' : ''}
    ${!meio || it.metodo ? `<label>Método de treino (aparece para o aluno)<textarea data-f="metodo" rows="2" placeholder="Ex.: PIRÂMIDE CRESCENTE: aumente a carga a cada série">${esc(it.metodo || '')}</textarea></label>` : ''}
    ${!meio || it.observacao ? `<label>Observação<input data-f="observacao" value="${esc(it.observacao || '')}" placeholder="Ex.: pegada supinada, banco a 30°"></label>` : ''}
    ${i < itens.length - 1 ? `<label class="chk"><input type="checkbox" data-f="combinado" ${it.combinado ? 'checked' : ''}> Combinar com o próximo (bi-set)</label>` : ''}` : ''}</div>`; };
  const sel = new Set();
  const barra = () => {
    const n = itens.filter((x) => sel.has(x.id)).length;
    $('#barra-t').innerHTML = n ? `<button class="btn sec" id="b-comb" ${n < 2 ? 'disabled' : ''}>Combinar (${n})</button><button class="btn perigo" id="b-exc">Excluir (${n})</button><button class="link" id="b-can">Cancelar</button>`
      : '<button class="btn sec" id="presets">Presets</button><button class="btn pri" id="add">Adicionar exercício</button>';
    if (n) { $('#b-comb').onclick = combinaSel; $('#b-exc').onclick = excluiSel; $('#b-can').onclick = () => { sel.clear(); desenha(); }; }
    else { $('#add').onclick = adiciona; $('#presets').onclick = () => gerenciaPresets(); }
  };
  const desenha = () => {
    barra();
    $('#itens').innerHTML = grupos(itens).map((g) => (g.length > 1
      ? `<div class="combo"><div class="rot">${nomeCombo(g.length)}</div>${g.map(([it, i]) => itemHtml(it, i)).join('')}</div>`
      : itemHtml(g[0][0], g[0][1]))).join('') || '<div class="card vazio-t"><p style="font-size:30px">🏋️</p><p>Para começar, adicione exercícios a esse treino.</p><button class="btn pri" id="add2">Adicionar exercícios</button></div>';
    if ($('#add2')) $('#add2').onclick = adiciona;
    $('#exp').textContent = itens.length && itens.every((x) => abertos.has(x.id)) ? 'Recolher todos ▴' : 'Expandir todos ▾';
    resumo();
  };
  // o último exercício nunca fica "combinado com o próximo"
  const arrumaUltimo = async () => { const u = itens[itens.length - 1]; if (u?.combinado) { u.combinado = false; await q(sb.from('treino_exercicios').update({ combinado: false }).eq('id', u.id)); } };
  const salvaLinhas = async (it, l, redesenha = false) => {
    it.linhas = l; it.series = resumoSeries(l); it.intervalo = l[0]?.intervalo || null; it.carga = l[0]?.carga || null;
    await q(sb.from('treino_exercicios').update({ linhas: l, series: it.series, intervalo: it.intervalo, carga: it.carga }).eq('id', it.id)); salvo();
    if (redesenha) desenha(); else resumo();
  };
  $('#itens').addEventListener('change', async (e) => {
    const li = e.target.closest('[data-l]');
    if (li) {
      const it = itens[+li.closest('[data-i]').dataset.i], j = +li.closest('[data-j]').dataset.j;
      const l = linhasDe(it).map((x) => ({ ...x })); l[j][li.dataset.l] = li.value.trim();
      // carga e intervalo da 1ª série descem para as seguintes que estão vazias
      if (j === 0 && li.dataset.l !== 'reps') l.forEach((x, k) => { if (k && !x[li.dataset.l]) x[li.dataset.l] = li.value.trim(); });
      return salvaLinhas(it, l, j === 0);
    }
    const el = e.target.closest('[data-f]'); if (!el) return;
    const it = itens[+el.closest('[data-i]').dataset.i], f = el.dataset.f;
    const v = el.type === 'checkbox' ? el.checked : (el.value.trim() || null);
    it[f] = v;
    await q(sb.from('treino_exercicios').update({ [f]: v }).eq('id', it.id)); salvo();
    if (f === 'combinado') { if (v) await ajustaCombo(); desenha(); } else if (f === 'series') resumo();
  });
  $('#itens').addEventListener('click', async (e) => {
    if (e.target.matches('[data-sel]')) { const it = itens[+e.target.closest('[data-i]').dataset.i]; e.target.checked ? sel.add(it.id) : sel.delete(it.id); return desenha(); }
    const tg = e.target.closest('[data-tg]');
    if (tg && !e.target.closest('[data-altx]') && tg.closest('[data-i]')) { const it = itens[+tg.closest('[data-i]').dataset.i]; abertos.has(it.id) ? abertos.delete(it.id) : abertos.add(it.id); return desenha(); }
    const b = e.target.closest('button'); if (!b || !b.closest('[data-i]')) return;
    const i = +b.closest('[data-i]').dataset.i;
    const it = itens[i];
    if (b.hasAttribute('data-menu')) {
      const aberto = b.closest('.ihead').querySelector('.menu-pop'); $$('.menu-pop').forEach((x) => x.remove()); if (aberto) return;
      b.closest('.ihead').insertAdjacentHTML('beforeend', `<div class="menu-pop">
        <button data-troca>Trocar exercício</button><button data-rep>Replicar séries em outros exercícios</button><button data-preset>Adicionar preset</button><button data-salvap>Salvar como preset</button><button data-alt>Adicionar exercício alternativo</button>
        ${it.combinado || itens[i - 1]?.combinado ? '<button data-sep>Separar do bi-set</button>' : ''}
        ${i ? '<button data-m="-1">Mover para cima</button>' : ''}${i < itens.length - 1 ? '<button data-m="1">Mover para baixo</button>' : ''}
        <hr><button class="perigo-t" data-x>Excluir</button></div>`);
      return;
    }
    $$('.menu-pop').forEach((x) => x.remove());
    if (b.hasAttribute('data-alt')) return escolheUmExercicio(`Alternativo para "${it.exercicios.nome}" (o aluno pode usar se o aparelho estiver ocupado):`, async (ex) => {
      if (ex.id === it.exercicio_id || (it.alternativos || []).some((x) => x.id === ex.id)) return toast('Esse exercício já está aí.');
      it.alternativos = [...(it.alternativos || []), { id: ex.id, nome: ex.nome, video_url: ex.video_url || null, instrucoes: ex.instrucoes || null }];
      await q(sb.from('treino_exercicios').update({ alternativos: it.alternativos }).eq('id', it.id)); desenha(); salvo(); toast('Alternativo adicionado.');
    });
    if (b.hasAttribute('data-altx')) { it.alternativos = it.alternativos.filter((_, k) => k !== +b.dataset.altx); await q(sb.from('treino_exercicios').update({ alternativos: it.alternativos }).eq('id', it.id)); desenha(); return salvo(); }
    if (b.hasAttribute('data-sep')) {
      const mexe = [];
      if (it.combinado) { it.combinado = false; mexe.push(it); }
      if (itens[i - 1]?.combinado) { itens[i - 1].combinado = false; mexe.push(itens[i - 1]); }
      for (const x of mexe) await q(sb.from('treino_exercicios').update({ combinado: false }).eq('id', x.id));
      desenha(); return salvo();
    }
    if (b.hasAttribute('data-troca')) return escolheUmExercicio(`Trocar "${it.exercicios.nome}" por:`, async (ex) => {
      const n = await q(sb.from('treino_exercicios').update({ exercicio_id: ex.id, video_url: null }).eq('id', it.id).select(SEL_ITEM).single());
      itens[i] = n; desenha(); salvo(); toast('Exercício trocado. Séries e método mantidos.');
    });
    if (b.hasAttribute('data-ladd')) { const l = linhasDe(it).map((x) => ({ ...x })), u = l[l.length - 1] || {}; l.push({ reps: u.reps || '', carga: u.carga || '', intervalo: u.intervalo || '' }); return salvaLinhas(it, l, true); }
    if (b.hasAttribute('data-lx')) { const l = linhasDe(it).map((x) => ({ ...x })); if (l.length < 2) return toast('O exercício precisa ter pelo menos 1 série.'); l.splice(+b.closest('[data-j]').dataset.j, 1); return salvaLinhas(it, l, true); }
    if (b.hasAttribute('data-preset')) return escolhePreset(async (p) => { it.metodo = p.metodo || it.metodo || null; await q(sb.from('treino_exercicios').update({ metodo: it.metodo }).eq('id', it.id)); salvaLinhas(it, p.linhas.map((x) => ({ reps: x.reps || '', carga: x.carga || '', intervalo: x.intervalo || '' })), true); });
    if (b.hasAttribute('data-rep')) {
      const outros = itens.map((x, k) => [x, k]).filter(([, k]) => k !== i);
      if (!outros.length) return toast('Não há outros exercícios neste treino.');
      const l0 = linhasDe(it);
      const m = modal(`<h2>Replicar séries</h2><p style="margin-top:4px">Copia as séries de <b>${esc(it.exercicios.nome)}</b> (${esc(l0.map((x) => x.reps || '—').join(' · '))}${l0[0]?.intervalo ? ' · ' + esc(l0[0].intervalo) : ''}) para os exercícios marcados.</p>
        <label class="chk" style="margin-top:10px"><input type="checkbox" id="rp-todos"> <b>Marcar todos</b></label>
        <div class="lista rolagem" style="margin-top:6px">${outros.map(([x, k]) => `<label class="chk" style="padding:7px 2px;border-bottom:1px solid var(--borda)"><input type="checkbox" data-rk="${k}"> ${k + 1}. ${esc(x.exercicios.nome)}<small style="margin-left:auto;color:var(--sub)">${esc(resumoItem(x).split(' · ').slice(0, 2).join(' · '))}</small></label>`).join('')}</div>
        <label class="chk" style="margin-top:10px"><input type="checkbox" id="rp-met" checked> Copiar também o método de treino</label>
        <label class="chk" style="margin-top:6px"><input type="checkbox" id="rp-carga"> Copiar também a carga</label>
        <div class="acoes"><button class="btn sec" data-n>Cancelar</button><button class="btn pri" data-s>Replicar</button></div>`);
      $('#rp-todos', m).onchange = (e) => $$('[data-rk]', m).forEach((c) => { c.checked = e.target.checked; });
      $('[data-n]', m).onclick = () => m.remove();
      $('[data-s]', m).onclick = async () => {
        const sel = $$('[data-rk]', m).filter((c) => c.checked).map((c) => +c.dataset.rk);
        if (!sel.length) return toast('Marque pelo menos um exercício.');
        const met = $('#rp-met', m).checked, carga = $('#rp-carga', m).checked; m.remove();
        for (const k of sel) {
          const x = itens[k], velhas = linhasDe(x);
          const l = l0.map((y, j) => ({ reps: y.reps || '', carga: carga ? (y.carga || '') : (velhas[j]?.carga || ''), intervalo: y.intervalo || '' }));
          x.linhas = l; x.series = resumoSeries(l); x.intervalo = l[0]?.intervalo || null; x.carga = l[0]?.carga || null;
          const upd = { linhas: l, series: x.series, intervalo: x.intervalo, carga: x.carga };
          if (met) { x.metodo = it.metodo || null; upd.metodo = x.metodo; }
          await q(sb.from('treino_exercicios').update(upd).eq('id', x.id));
        }
        desenha(); salvo(); toast(`Séries replicadas em ${sel.length} exercício${sel.length === 1 ? '' : 's'}.`);
      };
      return;
    }
    if (b.hasAttribute('data-salvap')) {
      const nome = await pergunta('Nome do preset', it.metodo ? it.metodo.split(':')[0].slice(0, 40) : ''); if (!nome) return;
      await q(sb.from('presets').insert({ nome, linhas: linhasDe(it).map((x) => ({ reps: x.reps, intervalo: x.intervalo })), metodo: it.metodo || null, ordem: 5 })); return toast('Preset "' + nome + '" salvo.');
    }
    if (b.dataset.m) { const j = i + +b.dataset.m; [itens[i], itens[j]] = [itens[j], itens[i]]; await arrumaUltimo(); desenha(); await reordena('treino_exercicios', itens); salvo(); }
    else if (b.hasAttribute('data-x')) {
      if (!await confirma(`Remover "${itens[i].exercicios.nome}" deste treino?`, 'Remover')) return;
      await q(sb.from('treino_exercicios').delete().eq('id', itens[i].id)); itens.splice(i, 1);
      await arrumaUltimo(); desenha(); await reordena('treino_exercicios', itens); salvo();
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.menu-pop,[data-menu]')) $$('.menu-pop').forEach((x) => x.remove()); });
  // arrastar pelo ≡ para mudar a ordem (mouse e celular)
  // tira o exercício do lugar sem desmanchar o bi-set de onde ele saiu
  const tira = (de, muda) => {
    const it = itens[de], ant = itens[de - 1];
    if (ant?.combinado && !it.combinado) { ant.combinado = false; muda.add(ant); }
    if (it.combinado) { it.combinado = false; muda.add(it); }
    itens.splice(de, 1); return it;
  };
  const ajustaCombo = async () => {
    for (let k = 0; k < itens.length; k++) {
      const it = itens[k]; if (!it.combinado) continue;
      const l = linhasDe(it); if (!l.some((x) => x.intervalo)) continue;
      let e = k; while (itens[e]?.combinado) e++;
      const u = itens[e];
      if (u && !linhasDe(u).some((x) => x.intervalo)) { const lu = linhasDe(u).map((x, j) => ({ ...x, intervalo: l[j]?.intervalo || l[0].intervalo })); u.linhas = lu; u.intervalo = lu[0]?.intervalo || null; await q(sb.from('treino_exercicios').update({ linhas: lu, intervalo: u.intervalo }).eq('id', u.id)); }
      const nl = l.map((x) => ({ ...x, intervalo: '' })); it.linhas = nl; it.intervalo = null;
      await q(sb.from('treino_exercicios').update({ linhas: nl, intervalo: null }).eq('id', it.id));
    }
  };
  const gravaMudancas = async (muda) => {
    desenha();
    for (const x of muda) await q(sb.from('treino_exercicios').update({ combinado: x.combinado }).eq('id', x.id));
    await arrumaUltimo(); await ajustaCombo(); await reordena('treino_exercicios', itens); salvo(); desenha();
  };
  // seleção em massa (igual ao MFit): combinar os marcados num bloco só, ou excluir todos
  const combinaSel = async () => {
    const idx = itens.map((x, k) => (sel.has(x.id) ? k : -1)).filter((k) => k >= 0);
    if (idx.length < 2) return toast('Marque pelo menos 2 exercícios para combinar.');
    const muda = new Set(), bloco = [];
    for (const k of [...idx].reverse()) bloco.unshift(tira(k, muda));
    const pos = idx[0];
    if (pos > 0 && itens[pos - 1]?.combinado) { itens[pos - 1].combinado = false; muda.add(itens[pos - 1]); }
    bloco.forEach((x, j) => { x.combinado = j < bloco.length - 1; muda.add(x); });
    itens.splice(pos, 0, ...bloco); sel.clear();
    await gravaMudancas(muda); toast(`${bloco.length} exercícios combinados (${nomeCombo(bloco.length).toLowerCase()}).`);
  };
  const excluiSel = async () => {
    const idx = itens.map((x, k) => (sel.has(x.id) ? k : -1)).filter((k) => k >= 0);
    if (!await confirma(`Remover ${idx.length} exercício${idx.length === 1 ? '' : 's'} deste treino?`, 'Remover')) return;
    const muda = new Set(), ids = [];
    for (const k of [...idx].reverse()) ids.push(tira(k, muda).id);
    await q(sb.from('treino_exercicios').delete().in('id', ids));
    ids.forEach((x) => muda.forEach((m) => { if (m.id === x) muda.delete(m); }));
    sel.clear(); await gravaMudancas(muda); toast('Exercícios removidos.');
  };
  const moveItem = async (de, para) => {
    if (de === para) return;
    const muda = new Set(), it = tira(de, muda);
    itens.splice(para, 0, it); await gravaMudancas(muda);
  };
  const juntaItem = async (de, alvo) => {
    if (de === alvo) return;
    const alvoIt = itens[alvo], muda = new Set(), it = tira(de, muda);
    let e = itens.indexOf(alvoIt); while (itens[e]?.combinado) e++;
    itens[e].combinado = true; muda.add(itens[e]);
    itens.splice(e + 1, 0, it); await gravaMudancas(muda);
    toast(`${it.exercicios.nome} combinado com ${alvoIt.exercicios.nome}.`);
  };
  $('#itens').addEventListener('pointerdown', (e) => {
    const h = e.target.closest('[data-drag]'); if (!h) return;
    e.preventDefault();
    const el = h.closest('.item'), de = +el.dataset.i; let para = de, junta = null;
    const box = el.getBoundingClientRect(), dy0 = e.clientY - box.top;
    const fant = el.cloneNode(true); fant.classList.add('fantasma'); fant.style.width = box.width + 'px'; fant.style.left = box.left + 'px'; fant.style.top = box.top + 'px';
    document.body.appendChild(fant); el.classList.add('arrastando');
    const mov = (ev) => {
      fant.style.top = (ev.clientY - dy0) + 'px';
      const outros = $$('#itens .item').filter((x) => x !== el);
      $$('#itens .item').forEach((x) => x.classList.remove('alvo-c', 'alvo-b', 'alvo-j'));
      para = outros.length; junta = null;
      const meio = outros.find((x) => { const r = x.getBoundingClientRect(); return ev.clientY > r.top + r.height * 0.3 && ev.clientY < r.bottom - r.height * 0.3; });
      if (meio) { junta = +meio.dataset.i; meio.classList.add('alvo-j'); para = null; }
      else for (const x of outros) { const r = x.getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { para = +x.dataset.i > de ? +x.dataset.i - 1 : +x.dataset.i; x.classList.add('alvo-c'); break; } }
      if (para === outros.length && outros.length) outros[outros.length - 1].classList.add('alvo-b');
      fant.dataset.dica = junta != null ? 'Soltar aqui = bi-set' : '';
      if (ev.clientY < 70) scrollBy(0, -12); else if (ev.clientY > innerHeight - 70) scrollBy(0, 12);
    };
    const fim = () => {
      removeEventListener('pointermove', mov); removeEventListener('pointerup', fim); removeEventListener('pointercancel', fim);
      fant.remove(); el.classList.remove('arrastando'); $$('#itens .item').forEach((x) => x.classList.remove('alvo-c', 'alvo-b', 'alvo-j'));
      if (junta != null) juntaItem(de, junta); else if (para != null) moveItem(de, para);
    };
    addEventListener('pointermove', mov); addEventListener('pointerup', fim); addEventListener('pointercancel', fim);
  });
  // adiciona com ou sem preset (séries, intervalo e método já preenchidos)
  const adiciona = () => escolheExercicio(async (ex, p) => {
    const l = p ? p.linhas.map((x) => ({ reps: x.reps || '', carga: x.carga || '', intervalo: x.intervalo || '' })) : null;
    const dados = { treino_id: id, exercicio_id: ex.id, ordem: itens.length };
    if (l) Object.assign(dados, { linhas: l, series: resumoSeries(l), intervalo: l[0]?.intervalo || null, carga: l[0]?.carga || null, metodo: p.metodo || null });
    const n = await q(sb.from('treino_exercicios').insert(dados).select(SEL_ITEM).single());
    itens.push(n); if (!p) abertos.add(n.id); desenha(); salvo();
  });
  $('#exp').onclick = () => { const todos = itens.every((x) => abertos.has(x.id)); itens.forEach((x) => (todos ? abertos.delete(x.id) : abertos.add(x.id))); desenha(); };
  $('#ver').onclick = () => visaoAluno(t, itens);
  $('#pdf').onclick = () => baixaPdf(t.rotina_id);
  if ($('#evo')) $('#evo').onclick = () => evolucaoCargas(t, itens);
  if ($('#add-t')) $('#add-t').onclick = (e) => { e.preventDefault(); novoTreino(t.rotina_id, irmaos.length); };
  desenha();
}
const linhasTxt = (l) => (l || []).map((x) => repsTxt(x.reps) + (x.intervalo ? ' · ' + x.intervalo : '')).join('  |  ');
function verPreset(p, { onAdd, onVoltar, onPadrao } = {}) {
  const m = modal(`<h2>${esc(p.nome)}${p.padrao ? ' <span class="tag azul">Padrão</span>' : ''}</h2>
    <div class="card" style="margin:10px 0 0"><b style="font-size:13px">Séries</b>${p.linhas.map((x, j) => `<div class="lin-v"><span>${j + 1}ª</span><span>${esc(repsTxt(x.reps) || '—')}</span><span>${esc(x.intervalo || '')}</span></div>`).join('')}</div>
    ${p.metodo ? `<div class="card" style="margin:10px 0 0"><b style="font-size:13px">Método de treino</b><p style="white-space:pre-line;font-size:13.5px;margin-top:4px">${esc(p.metodo)}</p></div>` : ''}
    <button class="btn sec larg" data-pd ${p.padrao ? 'disabled' : ''}>${p.padrao ? 'Este é o preset padrão' : 'Definir como padrão'}</button>
    ${onAdd ? '<button class="btn pri larg" data-ad style="margin-top:8px">Adicionar preset</button>' : ''}
    <button class="btn sec larg" data-n style="margin-top:8px">Voltar</button>`);
  $('[data-n]', m).onclick = () => { m.remove(); onVoltar && onVoltar(); };
  $('[data-pd]', m).onclick = async () => {
    await q(sb.from('presets').update({ padrao: false }).eq('padrao', true));
    await q(sb.from('presets').update({ padrao: true }).eq('id', p.id));
    p.padrao = true; toast('"' + p.nome + '" agora é o preset padrão.'); m.remove(); onPadrao && onPadrao(); onVoltar && onVoltar();
  };
  if (onAdd) $('[data-ad]', m).onclick = () => { m.remove(); onAdd(p); };
}
function formPreset(cb) {
  let l = [{ reps: '12', intervalo: '60s' }, { reps: '10', intervalo: '60s' }, { reps: '8', intervalo: '60s' }];
  const m = modal(`<h2>Criar novo preset</h2><label>Nome<input id="fp-n" placeholder="Ex.: PIRÂMIDE CRESCENTE"></label>
    <div class="lin-tit" style="grid-template-columns:34px 1fr 1fr 30px"><span>Série</span><span>Repetições</span><span>Intervalo</span><span></span></div><div id="fp-l"></div>
    <div class="lin-acoes"><button class="btn sec peq" id="fp-add">+ série</button></div>
    <label>Método de treino (explicação para o aluno)<textarea id="fp-m" rows="4" placeholder="Ex.: PIRÂMIDE CRESCENTE: aumente a carga a cada série e diminua as repetições."></textarea></label>
    <label class="chk" style="margin-top:10px"><input type="checkbox" id="fp-p"> Usar como preset padrão</label>
    <div class="acoes"><button class="btn sec" data-n>Cancelar</button><button class="btn pri" data-s>Salvar preset</button></div>`);
  const des = () => {
    $('#fp-l', m).innerHTML = l.map((x, j) => `<div class="lin" style="grid-template-columns:34px 1fr 1fr 30px" data-j="${j}"><span>${j + 1}ª</span><input data-k="reps" value="${esc(x.reps)}" placeholder="12"><input data-k="intervalo" value="${esc(x.intervalo)}" placeholder="60s"><button class="x" data-x>✕</button></div>`).join('');
    $$('#fp-l input', m).forEach((i) => i.oninput = () => { l[+i.closest('[data-j]').dataset.j][i.dataset.k] = i.value.trim(); });
    $$('#fp-l [data-x]', m).forEach((b) => b.onclick = () => { if (l.length > 1) { l.splice(+b.closest('[data-j]').dataset.j, 1); des(); } });
  };
  des();
  $('#fp-add', m).onclick = () => { const u = l[l.length - 1] || {}; l.push({ reps: u.reps || '', intervalo: u.intervalo || '' }); des(); };
  $('[data-n]', m).onclick = () => m.remove();
  $('[data-s]', m).onclick = async () => {
    const nome = $('#fp-n', m).value.trim(); if (!nome) return toast('Dê um nome ao preset.');
    const padrao = $('#fp-p', m).checked;
    if (padrao) await q(sb.from('presets').update({ padrao: false }).eq('padrao', true));
    const p = await q(sb.from('presets').insert({ nome, linhas: l.filter((x) => x.reps), metodo: $('#fp-m', m).value.trim() || null, ordem: 5, padrao }).select('*').single());
    m.remove(); toast('Preset "' + nome + '" salvo.'); cb && cb(p);
  };
}
// "Escolha um preset" ao adicionar um exercício
async function escolhePresetAdd(nomeEx, onSel) {
  const ps = await q(sb.from('presets').select('*').order('padrao', { ascending: false }).order('ordem').order('nome'));
  const m = modal(`<h2>Escolha um preset</h2><p style="margin-top:4px">Para <b style="color:var(--txt)">${esc(nomeEx)}</b>. O preset já preenche as séries, o intervalo e o método.</p>
    <input id="ep-b" placeholder="Pesquise por nome" style="margin-top:10px">
    <button class="btn pri larg" data-sem>Adicionar sem preset</button><button class="btn sec larg" data-novo style="margin-top:8px">Criar novo preset</button>
    <h3>Seus presets</h3><div class="lista rolagem" id="ep-l"></div>
    <div class="acoes"><button class="btn sec" data-n>Cancelar</button></div>`);
  const des = () => {
    const t = norm($('#ep-b', m).value);
    $('#ep-l', m).innerHTML = ps.filter((p) => norm(p.nome).includes(t)).map((p) => `<div class="preset-l"><div><b>${esc(p.nome)}${p.padrao ? ' <span class="tag azul">Padrão</span>' : ''}</b><small>${esc(linhasTxt(p.linhas))}</small></div>
      <div class="pl-b"><button class="link" data-ver="${p.id}">Ver preset</button><button class="link" data-ad="${p.id}">⊕ Adicionar</button></div></div>`).join('') || '<p class="vazio">Nenhum preset encontrado.</p>';
    $$('[data-ver]', m).forEach((b) => b.onclick = () => { const p = ps.find((x) => x.id === b.dataset.ver); m.classList.add('oculto'); verPreset(p, { onAdd: (pp) => { m.remove(); onSel(pp); }, onVoltar: () => m.classList.remove('oculto'), onPadrao: () => { ps.forEach((x) => (x.padrao = x.id === p.id)); des(); } }); });
    $$('[data-ad]', m).forEach((b) => b.onclick = () => { m.remove(); onSel(ps.find((x) => x.id === b.dataset.ad)); });
  };
  $('#ep-b', m).oninput = des; des();
  $('[data-sem]', m).onclick = () => { m.remove(); onSel(null); };
  $('[data-novo]', m).onclick = () => formPreset((p) => { m.remove(); onSel(p); });
  $('[data-n]', m).onclick = () => m.remove();
}
// botão "Presets" do treino: ver, criar, definir padrão e excluir
async function gerenciaPresets() {
  const ps = await q(sb.from('presets').select('*').order('padrao', { ascending: false }).order('ordem').order('nome'));
  const m = modal(`<h2>Presets</h2><p style="margin-top:4px">Modelos de séries para montar o treino mais rápido. O <b style="color:var(--txt)">padrão</b> é o usado em "Usar preset padrão".</p>
    <button class="btn pri larg" data-novo>Criar novo preset</button><div class="lista rolagem" id="gp-l" style="margin-top:12px"></div>
    <div class="acoes"><button class="btn sec" data-n>Fechar</button></div>`);
  const des = () => {
    $('#gp-l', m).innerHTML = ps.map((p) => `<div class="preset-l"><div><b>${esc(p.nome)}${p.padrao ? ' <span class="tag azul">Padrão</span>' : ''}</b><small>${esc(linhasTxt(p.linhas))}</small></div>
      <div class="pl-b"><button class="link" data-ver="${p.id}">Ver preset</button><button class="link perigo-t" data-px="${p.id}">Excluir</button></div></div>`).join('') || '<p class="vazio">Nenhum preset ainda.</p>';
    $$('[data-ver]', m).forEach((b) => b.onclick = () => { const p = ps.find((x) => x.id === b.dataset.ver); m.classList.add('oculto'); verPreset(p, { onVoltar: () => m.classList.remove('oculto'), onPadrao: () => { ps.forEach((x) => (x.padrao = x.id === p.id)); des(); } }); });
    $$('[data-px]', m).forEach((b) => b.onclick = async () => { const p = ps.find((x) => x.id === b.dataset.px); if (!await confirma(`Excluir o preset "${p.nome}"?`, 'Excluir')) return; await q(sb.from('presets').delete().eq('id', p.id)); ps.splice(ps.indexOf(p), 1); des(); });
  };
  des();
  $('[data-novo]', m).onclick = () => formPreset((p) => { if (p.padrao) ps.forEach((x) => (x.padrao = false)); ps.unshift(p); des(); });
  $('[data-n]', m).onclick = () => m.remove();
}
async function escolhePreset(onSel) {
  const ps = await q(sb.from('presets').select('*').order('ordem').order('nome'));
  const m = modal(`<h2>Aplicar preset</h2><p style="margin-top:4px">As séries do exercício serão trocadas pelas do preset.</p>
    <div class="lista rolagem" style="margin-top:10px">${ps.map((p) => `<div class="linha"><button class="nm" data-p="${p.id}" style="background:none;border:0;text-align:left;color:inherit;cursor:pointer;flex:1"><b>${esc(p.nome)}</b><small>${esc(p.linhas.map((x) => repsTxt(x.reps) + (x.intervalo ? ' · ' + x.intervalo : '')).join('  |  '))}</small></button><button class="x" data-px="${p.id}" title="Excluir preset">✕</button></div>`).join('') || '<p class="vazio">Nenhum preset ainda. Monte as séries de um exercício e toque em "Salvar como preset".</p>'}</div>
    <div class="acoes"><button class="btn sec" data-n>Fechar</button></div>`);
  $('[data-n]', m).onclick = () => m.remove();
  $$('[data-p]', m).forEach((b) => b.onclick = () => { m.remove(); onSel(ps.find((p) => p.id === b.dataset.p)); });
  $$('[data-px]', m).forEach((b) => b.onclick = async () => {
    const p = ps.find((x) => x.id === b.dataset.px); if (!await confirma(`Excluir o preset "${p.nome}"?`, 'Excluir')) return;
    await q(sb.from('presets').delete().eq('id', p.id)); b.closest('.linha').remove();
  });
}
function visaoAluno(t, itens) {
  const card = (it) => `<div class="ac">${thumb(it.exercicios.video_url)}<div><b>${esc(it.exercicios.nome)}</b>
    <small>${linhasDe(it).map((l, j) => `${j + 1}ª: ${esc(repsTxt(l.reps) || '—')}${l.carga ? ' · ' + esc(l.carga) + (/^\d+([.,]\d+)?$/.test(l.carga) ? ' kg' : '') : ''}${l.intervalo ? ' · ' + esc(l.intervalo) : ''}`).join('<br>')}</small>
    ${it.metodo ? `<p style="font-size:13px;margin-top:4px">${esc(it.metodo)}</p>` : ''}${it.observacao ? `<p style="font-size:13px;margin-top:4px">${esc(it.observacao)}</p>` : ''}</div></div>`;
  const corpo = grupos(itens).map((g) => (g.length > 1 ? `<div class="grp"><small>${nomeCombo(g.length)}</small>${g.map(([it]) => card(it)).join('')}</div>` : card(g[0][0]))).join('');
  const m = modal(`<div class="aluno-prev"><small>Assim o aluno vê no app</small><h2 style="margin-top:4px">${esc(t.nome)}${t.grupo ? ' · ' + esc(t.grupo) : ''}</h2>
    ${t.orientacoes ? `<p style="margin-top:6px">${esc(t.orientacoes)}</p>` : ''}${corpo || '<p>Sem exercícios.</p>'}</div>
    <div class="acoes"><button class="btn sec" data-n>Fechar</button></div>`);
  $('[data-n]', m).onclick = () => m.remove();
}

// ---------------- exercícios ----------------
const carregaExercicios = () => q(sb.from('exercicios').select('*').order('nome'));
function listaExercicios(ex, filtro, grupo, extra = () => '') {
  const t = norm(filtro);
  return ex.filter((e) => (!grupo || e.grupo_muscular === grupo) && norm(e.nome).includes(t)).map((e) => `<button class="linha" data-id="${e.id}">${thumb(e.video_url)}
    <div class="nm"><b>${esc(e.nome)}</b><small>${esc([e.grupo_muscular, e.equipamento, e.categoria !== 'Musculação' ? e.categoria : ''].filter(Boolean).join(' · '))}</small></div>${extra(e)}</button>`).join('') || '<p class="vazio">Nenhum exercício encontrado.</p>';
}
const chipsGrupos = (ex) => ['', ...[...new Set(ex.map((e) => e.grupo_muscular).filter(Boolean))].sort((a, b) => a.localeCompare(b))].map((g) => `<button class="chip ${g ? '' : 'sel'}" data-g="${esc(g)}">${esc(g || 'Todos')}</button>`).join('');

async function escolheUmExercicio(titulo, cb) {
  const ex = await carregaExercicios(); let grupo = '';
  const m = modal(`<h2>${esc(titulo)}</h2><input id="tb" placeholder="Buscar exercício…" style="margin-top:12px"><div class="chips" id="tc">${chipsGrupos(ex)}</div>
    <div class="lista rolagem" id="tl"></div><div class="acoes"><button class="btn sec" data-n>Cancelar</button></div>`, 'largo');
  const des = () => {
    $('#tl', m).innerHTML = listaExercicios(ex, $('#tb', m).value, grupo, () => '<span class="mais">⇄</span>');
    $$('#tl [data-id]', m).forEach((b) => b.onclick = () => { m.remove(); cb(ex.find((x) => x.id === b.dataset.id)); });
  };
  $('#tb', m).oninput = des;
  $('#tc', m).onclick = (e) => { const c = e.target.closest('[data-g]'); if (!c) return; grupo = c.dataset.g; $$('[data-g]', m).forEach((x) => x.classList.toggle('sel', x === c)); des(); };
  $('[data-n]', m).onclick = () => m.remove();
  des(); setTimeout(() => $('#tb', m).focus(), 50);
}
async function escolheExercicio(onAdd) {
  const [ex, pad] = await Promise.all([carregaExercicios(), q(sb.from('presets').select('*').eq('padrao', true).limit(1))]);
  const padrao = pad[0] || null, add = {}; let grupo = '', fav = false, total = 0;
  const m = modal(`<h2>Adicionar exercício</h2><input id="pb" placeholder="Buscar exercício…" style="margin-top:12px">
    <div class="chips" id="pf"><button class="chip sel" data-fav="0">Todos</button><button class="chip" data-fav="1">⭐ Favoritos</button></div>
    <div class="chips" id="pc">${chipsGrupos(ex)}</div>
    <div class="lista rolagem" id="pl"></div>
    <div class="acoes"><button class="btn sec" id="pnovo" style="margin-right:auto">+ Criar exercício</button><span class="cont-ad" id="pt">Exercícios adicionados: 0</span><button class="btn pri" data-n>Concluir</button></div>`, 'largo');
  const des = () => {
    const t = norm($('#pb', m).value);
    $('#pl', m).innerHTML = ex.filter((e) => (!grupo || e.grupo_muscular === grupo) && (!fav || e.favorito) && norm(e.nome).includes(t)).map((e) => `<div class="ex-add" data-id="${e.id}">${thumb(e.video_url)}
      <div class="nm"><b>${esc(e.nome)}</b><small>${esc([e.grupo_muscular, e.categoria !== 'Musculação' ? e.categoria : ''].filter(Boolean).join(' · '))}${add[e.id] ? ` · <span class="ja">✓ Já adicionado${add[e.id] > 1 ? ' ' + add[e.id] + 'x' : ''}</span>` : ''}</small>
        <div class="ex-b"><button class="link" data-a>⊕ Adicionar</button>${padrao ? `<button class="link" data-p title="${esc(padrao.nome)}">⊕ Usar preset padrão</button>` : ''}</div></div>
      <button class="estrela ${e.favorito ? 'on' : ''}" data-fv title="Favorito">${e.favorito ? '★' : '☆'}</button></div>`).join('') || '<p class="vazio">Nenhum exercício encontrado.</p>';
  };
  const feito = (e) => { add[e.id] = (add[e.id] || 0) + 1; total++; $('#pt', m).textContent = 'Exercícios adicionados: ' + total; des(); };
  $('#pl', m).onclick = async (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const e = ex.find((x) => x.id === b.closest('[data-id]').dataset.id);
    if (b.hasAttribute('data-fv')) { e.favorito = !e.favorito; des(); await q(sb.from('exercicios').update({ favorito: e.favorito }).eq('id', e.id)); return; }
    if (b.hasAttribute('data-p')) { b.disabled = true; await onAdd(e, padrao); feito(e); return; }
    if (b.hasAttribute('data-a')) escolhePresetAdd(e.nome, async (p) => { await onAdd(e, p); feito(e); });
  };
  $('#pb', m).oninput = des;
  $('#pf', m).onclick = (e) => { const c = e.target.closest('[data-fav]'); if (!c) return; fav = c.dataset.fav === '1'; $$('[data-fav]', m).forEach((x) => x.classList.toggle('sel', x === c)); des(); };
  $('#pc', m).onclick = (e) => { const c = e.target.closest('[data-g]'); if (!c) return; grupo = c.dataset.g; $$('[data-g]', m).forEach((x) => x.classList.toggle('sel', x === c)); des(); };
  $('[data-n]', m).onclick = () => m.remove();
  $('#pnovo', m).onclick = () => formExercicio({}, (novo) => { if (!novo) return; ex.push(novo); ex.sort((a, b) => a.nome.localeCompare(b.nome)); $('#pb', m).value = novo.nome; des(); });
  des(); setTimeout(() => $('#pb', m).focus(), 50);
}
function formExercicio(e, cb) {
  const tipoDe = (u) => (!u ? 'sem' : ytId(u) ? 'yt' : ehImagem(u) ? 'foto' : 'video');
  let tipo = tipoDe(e.video_url), arquivo = null;
  const cats = [...new Set([...CATEGORIAS, e.categoria].filter(Boolean))];
  const m = modal(`<h2>${e.id ? 'Editar exercício' : 'Criar exercício'}</h2>
    <label>Nome<input name="nome" value="${esc(e.nome || '')}" autocomplete="off"></label>
    <label>Mídia<select id="fx-tipo"><option value="sem">Sem mídia</option><option value="foto">Foto/GIF</option><option value="video">Vídeo do celular</option><option value="yt">Link do YouTube</option></select></label>
    <div id="fx-midia"></div><div id="prev" style="margin-top:8px"></div>
    <div class="grade"><label>Grupo muscular<input name="grupo_muscular" list="dl-grupos" value="${esc(e.grupo_muscular || '')}" placeholder="Selecione ou escreva"></label>
    <label>Categoria<input name="categoria" list="dl-cats" value="${esc(e.categoria || 'Musculação')}"></label></div>
    <datalist id="dl-grupos">${GRUPOS.map((g) => `<option value="${g}">`).join('')}</datalist><datalist id="dl-cats">${cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
    <label>Equipamento (opcional)<input name="equipamento" value="${esc(e.equipamento || '')}" placeholder="Barra, halteres, polia…"></label>
    <label>Instruções de execução (aparecem para o aluno)<textarea name="instrucoes">${esc(e.instrucoes || '')}</textarea></label>
    <label style="margin-top:12px">Adicionar aos favoritos</label><div class="sim-nao"><label class="chk"><input type="radio" name="fx-fav" value="1" ${e.favorito ? 'checked' : ''}> Sim</label><label class="chk"><input type="radio" name="fx-fav" value="0" ${e.favorito ? '' : 'checked'}> Não</label></div>
    <p class="erro" id="fx-x"></p>
    <div class="acoes">${e.id ? '<button class="btn perigo" data-x style="margin-right:auto">Excluir</button>' : ''}<button class="btn sec" data-n>Cancelar</button><button class="btn pri" data-s>Salvar</button></div>`);
  $('#fx-tipo', m).value = tipo;
  const prev = () => {
    const u = arquivo ? URL.createObjectURL(arquivo) : tipo === 'yt' ? $('#fx-yt', m)?.value.trim() : (tipoDe(e.video_url) === tipo ? e.video_url : '');
    let h = '';
    if (tipo === 'yt') { const id = ytId(u); h = id ? `<img class="thumb" style="width:160px;height:90px" src="https://img.youtube.com/vi/${id}/mqdefault.jpg" data-video="${id}">` : (u ? '<small style="color:var(--alerta)">Link do YouTube não reconhecido.</small>' : ''); }
    else if (tipo === 'foto' && u) h = `<img src="${esc(u)}" style="max-width:200px;max-height:160px;border-radius:10px">`;
    else if (tipo === 'video' && u) h = `<video src="${esc(u)}" controls playsinline muted style="max-width:240px;max-height:200px;border-radius:10px;background:#000"></video>`;
    $('#prev', m).innerHTML = h;
  };
  const campo = () => {
    $('#fx-midia', m).innerHTML = tipo === 'yt' ? `<label>Link do vídeo no YouTube<input id="fx-yt" value="${esc(ytId(e.video_url) ? e.video_url : '')}" placeholder="https://youtu.be/…"></label>`
      : tipo === 'sem' ? '' : `<label class="foto-up">${tipo === 'foto' ? '🖼️ Escolher foto ou GIF' : '🎬 Escolher vídeo (até 50 MB, de preferência MP4)'}<input type="file" id="fx-arq" accept="${tipo === 'foto' ? 'image/*' : 'video/mp4,video/quicktime,video/webm'}" hidden></label><small id="fx-nome" style="color:var(--sub)">${tipoDe(e.video_url) === tipo ? 'Mídia atual mantida. Escolha outra para trocar.' : ''}</small>`;
    if ($('#fx-yt', m)) $('#fx-yt', m).oninput = prev;
    if ($('#fx-arq', m)) $('#fx-arq', m).onchange = (ev) => {
      const f = ev.target.files?.[0]; if (!f) return;
      if (f.size > 50 * 1024 * 1024) { arquivo = null; $('#fx-nome', m).textContent = 'Arquivo grande demais (máximo 50 MB). Corte ou comprima o vídeo.'; return; }
      arquivo = f; $('#fx-nome', m).textContent = f.name + ' · ' + (f.size / 1048576).toFixed(1) + ' MB'; prev();
    };
    prev();
  };
  $('#fx-tipo', m).onchange = (ev) => { tipo = ev.target.value; arquivo = null; campo(); };
  campo();
  $('[data-n]', m).onclick = () => m.remove();
  $('[data-s]', m).onclick = async () => {
    const v = Object.fromEntries($$('input[name],textarea[name]', m).filter((i) => i.type !== 'radio').map((i) => [i.name, i.value.trim() || null]));
    if (!v.nome) return toast('Informe o nome do exercício.');
    v.categoria = v.categoria || 'Musculação';
    v.favorito = $('[name=fx-fav]:checked', m)?.value === '1';
    const b = $('[data-s]', m); b.disabled = true;
    try {
      if (tipo === 'sem') v.video_url = null;
      else if (tipo === 'yt') { const u = $('#fx-yt', m).value.trim(); if (u && !ytId(u)) { b.disabled = false; return toast('Link do YouTube não reconhecido.'); } v.video_url = u || null; }
      else if (arquivo) {
        b.textContent = 'Enviando mídia…';
        const ext = (arquivo.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
        const caminho = `${sessao.user.id}/${Date.now()}-${norm(v.nome).replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.${ext}`;
        const { error } = await sb.storage.from('midia').upload(caminho, arquivo, { contentType: arquivo.type || undefined, upsert: false });
        if (error) throw error;
        v.video_url = sb.storage.from('midia').getPublicUrl(caminho).data.publicUrl;
      } else if (tipoDe(e.video_url) !== tipo) { b.disabled = false; b.textContent = 'Salvar'; return toast(tipo === 'foto' ? 'Escolha a foto ou mude a mídia para "Sem mídia".' : 'Escolha o vídeo ou mude a mídia para "Sem mídia".'); }
      const row = e.id ? await q(sb.from('exercicios').update(v).eq('id', e.id).select().single()) : await q(sb.from('exercicios').insert(v).select().single());
      m.remove(); toast('Exercício salvo.'); cb(row);
    } catch (err) {
      b.disabled = false; b.textContent = 'Salvar';
      $('#fx-x', m).textContent = 'Não consegui salvar: ' + (err.message || err);
    }
  };
  if (e.id) $('[data-x]', m).onclick = async () => {
    if (!await confirma(`Excluir "${e.nome}" da biblioteca?`)) return;
    const { error } = await sb.from('exercicios').delete().eq('id', e.id);
    if (error) return toast(error.code === '23503' ? 'Este exercício está em algum treino. Tire ele dos treinos antes de excluir.' : 'Erro: ' + error.message);
    m.remove(); toast('Exercício excluído.'); cb(null, e.id);
  };
  setTimeout(() => $('[name=nome]', m).focus(), 50);
}
async function telaExercicios() {
  let ex = await carregaExercicios(), aba = 'todos', grupo = '', cat = '';
  main.innerHTML = `<a class="voltar" href="#/inicio">‹ Início</a><h1>Biblioteca de exercícios</h1><p id="cont"></p>
    <button class="criar-ex" id="novo">+ Criar exercício</button>
    <input id="busca" placeholder="Buscar exercícios…" style="margin-top:12px">
    <div class="chips" id="abas-ex"><button class="chip sel" data-ab="todos">Todos</button><button class="chip" data-ab="fav">⭐ Favoritos</button><button class="chip" data-ab="app">Exercícios do app</button><button class="chip" data-ab="meu">Seus exercícios</button></div>
    <div class="filtros"><select id="f-g"></select><select id="f-c"></select><button class="link" id="limpa">Limpar</button></div>
    <div class="lista" id="lista"></div>`;
  const opts = () => {
    const gs = [...new Set(ex.map((e) => e.grupo_muscular).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    const cs = [...new Set(ex.map((e) => e.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    $('#f-g').innerHTML = '<option value="">Grupos musculares</option>' + gs.map((g) => `<option ${g === grupo ? 'selected' : ''}>${esc(g)}</option>`).join('');
    $('#f-c').innerHTML = '<option value="">Categorias</option>' + cs.map((c) => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('');
  };
  const des = () => {
    $('#cont').textContent = `${ex.length} exercícios · ${ex.filter((e) => temMidia(e.video_url)).length} com mídia · ${ex.filter((e) => e.favorito).length} favoritos`;
    const t = norm($('#busca').value);
    const vis = ex.filter((e) => (aba === 'todos' || (aba === 'fav' ? e.favorito : e.origem === aba)) && (!grupo || e.grupo_muscular === grupo) && (!cat || e.categoria === cat) && norm(e.nome).includes(t));
    $('#lista').innerHTML = vis.map((e) => `<div class="ex-add" data-id="${e.id}">${thumb(e.video_url)}<div class="nm" data-ed><b>${esc(e.nome)}</b>
      <div class="tags-ex">${e.grupo_muscular ? `<span class="tag">${esc(e.grupo_muscular)}</span>` : ''}${e.categoria ? `<span class="tag">${esc(e.categoria)}</span>` : ''}${temMidia(e.video_url) ? '' : '<span class="tag alerta">Sem mídia</span>'}${e.correcao_video ? '<span class="tag azul">Correção por vídeo</span>' : ''}</div></div>
      <button class="estrela ${e.favorito ? 'on' : ''}" data-fv title="Favorito">${e.favorito ? '★' : '☆'}</button></div>`).join('') || `<p class="vazio">${aba === 'meu' ? 'Você ainda não criou exercícios. Toque em "+ Criar exercício".' : aba === 'fav' ? 'Nenhum favorito ainda. Toque na estrela de um exercício.' : 'Nenhum exercício encontrado.'}</p>`;
  };
  const atualiza = (row, apagado) => {
    if (apagado) ex = ex.filter((e) => e.id !== apagado);
    else if (row) { const i = ex.findIndex((e) => e.id === row.id); if (i >= 0) ex[i] = row; else ex.push(row); ex.sort((a, b) => a.nome.localeCompare(b.nome)); }
    opts(); des();
  };
  $('#lista').onclick = async (ev) => {
    const card = ev.target.closest('[data-id]'); if (!card) return;
    const e = ex.find((x) => x.id === card.dataset.id);
    if (ev.target.closest('[data-fv]')) { e.favorito = !e.favorito; des(); await q(sb.from('exercicios').update({ favorito: e.favorito }).eq('id', e.id)); return; }
    if (ev.target.closest('[data-video],[data-arq],video')) return;
    formExercicio(e, atualiza);
  };
  $('#busca').oninput = des;
  $('#abas-ex').onclick = (ev) => { const c = ev.target.closest('[data-ab]'); if (!c) return; aba = c.dataset.ab; $$('[data-ab]').forEach((x) => x.classList.toggle('sel', x === c)); des(); };
  $('#f-g').onchange = (ev) => { grupo = ev.target.value; des(); };
  $('#f-c').onchange = (ev) => { cat = ev.target.value; des(); };
  $('#limpa').onclick = () => { grupo = ''; cat = ''; $('#busca').value = ''; opts(); des(); };
  $('#novo').onclick = () => formExercicio({}, atualiza);
  atualiza();
}

// ---------------- planilha aeróbica (estilo MFit) ----------------
const EX_AER = 'Opção A - Esteira: 20 min, 5 min leve + 15 min em ritmo moderado (dá para falar frases curtas).\nOpção B - Bike: 20 min em ritmo moderado.\nOpção C - Escada: 15 min em ritmo moderado.';
async function telaAerobico(id) {
  const r = await q(sb.from('rotinas').select('*, alunos(id,nome,pace), treinos(id,ordem,nome,grupo,orientacoes)').eq('id', id).single());
  const ts = (r.treinos || []).sort((a, b) => a.ordem - b.ordem), doAluno = !!r.aluno_id;
  // execuções de cada treino aeróbico (sessões do aluno)
  const exec = {};
  if (doAluno && ts.length) (await q(sb.from('sessoes').select('treino_id,data').in('treino_id', ts.map((t) => t.id)).order('data', { ascending: false }))).forEach((x) => { const e = exec[x.treino_id] ||= { n: 0, ult: x.data }; e.n++; });
  const pc = r.alunos?.pace || null;
  if (doAluno) vistaFicha[r.aluno_id] = 'aer';
  main.innerHTML = `<a class="voltar" href="${doAluno ? '#/aluno/' + r.alunos.id : '#/rotinas'}">‹ ${doAluno ? esc(r.alunos.nome) : 'Biblioteca de treinos'}</a>
    <div class="cab"><div><h1>🏃 Aeróbico</h1><p>${doAluno ? 'Planilha de ' + esc(r.alunos.nome) : 'Modelo da biblioteca'}</p></div></div>
    <div class="card"><label>Nome da planilha<input id="ae-nome" value="${esc(r.nome)}"></label>
      <label>Instruções gerais (o aluno vê em cima de tudo)<textarea id="ae-or" rows="5" placeholder="Ex.: Ao terminar o treino de musculação, faça um alongamento leve. Mantenha uma intensidade em que consiga falar frases curtas. Em caso de dor no peito, tontura ou falta de ar, pare e me avise.">${esc(r.orientacoes || '')}</textarea></label>
      ${doAluno ? `<label class="chk" style="margin-top:10px"><input type="checkbox" id="ae-at" ${r.ativa ? 'checked' : ''}> Planilha ativa (o aluno vê no app). Desmarque para arquivar.</label>` : ''}
      <button class="btn pri larg" id="ae-salva" style="margin-top:12px">Salvar</button></div>
    ${doAluno ? `<div class="card"><div class="cab" style="margin:0"><div><h2>⏱ Pace</h2><p style="font-size:13px">Distância e tempo de um teste ou corrida do aluno. O app calcula o ritmo (min/km) e a velocidade.</p></div></div>
      <div class="grade3" style="margin-top:8px"><label>Distância (km)<input id="pc-km" inputmode="decimal" value="${pc ? String(pc.km).replace('.', ',') : ''}" placeholder="5"></label><label>Tempo (mm:ss ou h:mm:ss)<input id="pc-t" value="${esc(pc?.tempo || '')}" placeholder="30:00"></label><label>Resultado<input id="pc-res" disabled value="${pc ? esc(pc.pace + ' min/km · ' + pc.kmh + ' km/h') : ''}"></label></div>
      ${pc?.data ? `<p style="font-size:12.5px;margin-top:4px">Último registro: ${dataBR(pc.data)}</p>` : ''}
      <button class="btn sec" id="pc-salva" style="margin-top:8px">Calcular e salvar</button></div>` : ''}
    <div class="grade-aer" id="ae-ts">${ts.map((t, i) => `<div class="card aer-t" data-t="${t.id}">
      <div class="cab" style="margin:0"><b style="font-size:14px">Treino ${i + 1}</b>${doAluno ? `<span class="tag ${exec[t.id] ? 'ok' : ''}" style="margin-left:8px">${exec[t.id] ? `Executado ${exec[t.id].n}x · último ${dataBR(exec[t.id].ult)}` : 'Não executado'}</span>` : ''}<button class="link perigo-t" data-x style="margin-left:auto;padding:0">Excluir</button></div>
      <label>Título<input data-k="nome" value="${esc(t.nome)}"></label>
      <label>Subtítulo<input data-k="grupo" value="${esc(t.grupo || '')}" placeholder="Ex.: PÓS-TREINO DE MUSCULAÇÃO"></label>
      <label>Descrição (opções, tempo, intensidade)<textarea data-k="orientacoes" rows="7" placeholder="${esc(EX_AER)}">${esc(t.orientacoes || '')}</textarea></label>
      ${t.orientacoes ? '' : '<button class="link" data-ex style="font-size:13px">Usar texto de exemplo</button>'}</div>`).join('')}
      <button class="card aer-add" id="ae-add">+ Adicionar treino</button></div>
    <div class="rodape"><button class="btn sec" id="ae-bib">Salvar cópia na biblioteca</button>${doAluno ? '' : '<button class="btn sec" id="ae-env">Enviar para um aluno</button>'}<button class="btn perigo" id="ae-del">Excluir planilha</button></div>`;
  const salvaCab = async (msg) => {
    const dados = { nome: $('#ae-nome').value.trim() || 'TREINO AERÓBICO', orientacoes: $('#ae-or').value.trim() || null };
    if (doAluno) dados.ativa = $('#ae-at').checked;
    await q(sb.from('rotinas').update(dados).eq('id', id)); if (msg) toast('Planilha salva.');
  };
  $('#ae-salva').onclick = () => salvaCab(true);
  if ($('#pc-salva')) $('#pc-salva').onclick = async () => {
    const km = parseFloat($('#pc-km').value.replace(',', '.')), p = $('#pc-t').value.trim().split(':').map(Number);
    if (!(km > 0) || p.some((x) => !Number.isFinite(x)) || p.length < 2 || p.length > 3) return toast('Preencha a distância (ex.: 5) e o tempo (ex.: 30:00).');
    const seg = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
    if (!(seg > 0)) return toast('Tempo inválido.');
    const spk = Math.round(seg / km), pace = `${Math.floor(spk / 60)}:${String(spk % 60).padStart(2, '0')}`;
    const kmh = (km / (seg / 3600)).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    const v = { km, tempo: $('#pc-t').value.trim(), pace, kmh, data: hoje() };
    await q(sb.from('alunos').update({ pace: v }).eq('id', r.aluno_id));
    $('#pc-res').value = `${pace} min/km · ${kmh} km/h`; toast('Pace salvo.');
  };
  $('#ae-nome').onchange = () => salvaCab(); $('#ae-or').onchange = () => salvaCab();
  if (doAluno) $('#ae-at').onchange = () => salvaCab(true);
  $$('.aer-t [data-k]').forEach((c) => c.onchange = async () => { await q(sb.from('treinos').update({ [c.dataset.k]: c.value.trim() || null }).eq('id', c.closest('[data-t]').dataset.t)); toast('Salvo.'); });
  $$('.aer-t [data-ex]').forEach((b) => b.onclick = async () => { const ta = $('[data-k=orientacoes]', b.closest('[data-t]')); ta.value = EX_AER; await q(sb.from('treinos').update({ orientacoes: EX_AER }).eq('id', b.closest('[data-t]').dataset.t)); b.remove(); ta.focus(); });
  $$('.aer-t [data-x]').forEach((b) => b.onclick = async () => { if (!await confirma('Excluir este treino aeróbico?', 'Excluir')) return; await q(sb.from('treinos').delete().eq('id', b.closest('[data-t]').dataset.t)); rota(); });
  $('#ae-add').onclick = async () => { await salvaCab(); await q(sb.from('treinos').insert({ rotina_id: id, ordem: ts.length ? ts[ts.length - 1].ordem + 1 : 0, nome: 'TREINO AERÓBICO', grupo: ts[ts.length - 1]?.grupo || null })); rota(); };
  $('#ae-bib').onclick = async () => { await salvaCab(); await q(sb.rpc('copia_rotina', { p_rotina: id, p_aluno: null })); toast('Cópia salva na Biblioteca de treinos.'); };
  if ($('#ae-env')) $('#ae-env').onclick = () => escolheAluno(async (aid) => { await salvaCab(); const nid = await q(sb.rpc('copia_rotina', { p_rotina: id, p_aluno: aid })); toast('Planilha enviada.'); location.hash = '#/aerobico/' + nid; });
  $('#ae-del').onclick = async () => { if (!await mandaLixo(id)) return; location.hash = doAluno ? '#/aluno/' + r.alunos.id : '#/rotinas'; };
}

// ---------------- biblioteca de treinos ----------------
async function telaModelos(pastaId) {
  let [ps, rs] = await Promise.all([
    q(sb.from('pastas').select('id,nome,ordem').order('ordem').order('nome')),
    q(sb.from('rotinas').select('id,nome,objetivo,nivel,pasta_id,tipo,excluida_em,treinos(id)').is('aluno_id', null).order('nome')),
  ]);
  const lixo = rs.filter((r) => r.excluida_em); rs = rs.filter((r) => !r.excluida_em);
  const pasta = pastaId ? ps.find((p) => p.id === pastaId) : null;
  if (pastaId && !pasta) { location.hash = '#/rotinas'; return; }
  const qtd = (pid) => rs.filter((r) => r.pasta_id === pid).length;
  const linhaPasta = (p) => `<a class="linha pasta-l" href="#/rotinas/${p.id}"><span class="pasta-ic">📁</span><div class="nm"><b>${esc(p.nome)}</b></div><span class="tag">${qtd(p.id)} rotina${qtd(p.id) === 1 ? '' : 's'}</span><span class="seta">›</span></a>`;
  const botoes = `<div class="acoes"><button class="btn sec" id="np">+ Nova pasta</button><button class="btn sec" id="na">+ Planilha aeróbica</button><button class="btn pri" id="nr">+ Nova rotina modelo</button></div>`;
  if (pasta) {
    main.innerHTML = `<a class="voltar" href="#/rotinas">‹ Biblioteca de treinos</a><div class="cab"><div><h1>📁 ${esc(pasta.nome)}</h1><p>Rotinas desta pasta.</p></div><div class="acoes"><button class="btn pri" id="nr">+ Nova rotina nesta pasta</button></div></div>
      <div class="card"><input id="bq" class="busca" placeholder="Procurar rotina"><div class="lista" id="lr" style="margin-top:10px"></div>
      <div class="duas-b" style="margin-top:14px"><button class="btn sec" data-ren>Editar pasta</button><button class="btn sec perigo-t" data-delp>Excluir pasta</button></div></div>`;
    const des = () => { const t = norm($('#bq').value); $('#lr').innerHTML = rs.filter((r) => r.pasta_id === pasta.id && norm(r.nome).includes(t)).map((r) => linhaRotina(r, false)).join('') || '<p class="vazio">Nenhuma rotina nesta pasta.</p>'; };
    $('#bq').oninput = des; des();
    $('#nr').onclick = async () => {
      const r = await q(sb.from('rotinas').insert({ aluno_id: null, nome: 'Nova rotina modelo', pasta_id: pasta.id }).select('id').single());
      await q(sb.from('treinos').insert({ rotina_id: r.id, ordem: 0, nome: 'Treino 1' }));
      location.hash = '#/rotina/' + r.id;
    };
    $('[data-ren]').onclick = async () => { const n = await pergunta('Nome da pasta', pasta.nome); if (!n) return; await q(sb.from('pastas').update({ nome: n }).eq('id', pasta.id)); rota(); };
    $('[data-delp]').onclick = async () => { if (!await confirma(`Excluir a pasta "${pasta.nome}"? As rotinas dela vão para "Sem pasta".`)) return; await q(sb.from('pastas').delete().eq('id', pasta.id)); location.hash = '#/rotinas'; };
    return;
  }
  main.innerHTML = `<div class="cab"><div><h1>Biblioteca de treinos</h1><p>Rotinas modelo para copiar para os alunos.</p></div>${botoes}</div>
    <div class="card"><input id="bq" class="busca" placeholder="Procurar pasta ou rotina"><div id="res"></div></div>`;
  const des = () => {
    const t = norm($('#bq').value);
    const pf = ps.filter((p) => norm(p.nome).includes(t));
    const rf = rs.filter((r) => (t ? norm(r.nome).includes(t) : !r.pasta_id));
    $('#res').innerHTML = `<h3>Pastas</h3><div class="lista">${pf.map(linhaPasta).join('') || '<p class="vazio">Nenhuma pasta.</p>'}</div>
      <h3>${t ? 'Rotinas encontradas' : 'Rotinas sem pasta'}</h3><div class="lista">${rf.map((r) => linhaRotina(r, false)).join('') || '<p class="vazio">Nenhuma rotina.</p>'}</div>${t ? '' : lixoHtml(lixo)}`;
    ligaLixo();
  };
  $('#bq').oninput = des; des();
  $('#na').onclick = async () => {
    const r = await q(sb.from('rotinas').insert({ aluno_id: null, nome: 'TREINO AERÓBICO', tipo: 'aerobico' }).select('id').single());
    await q(sb.from('treinos').insert({ rotina_id: r.id, ordem: 0, nome: 'TREINO AERÓBICO', grupo: 'PÓS-TREINO DE MUSCULAÇÃO' }));
    location.hash = '#/aerobico/' + r.id;
  };
  $('#np').onclick = async () => { const n = await pergunta('Nome da pasta'); if (!n) return; await q(sb.from('pastas').insert({ nome: n, ordem: ps.length })); rota(); };
  $('#nr').onclick = async () => {
    const r = await q(sb.from('rotinas').insert({ aluno_id: null, nome: 'Nova rotina modelo' }).select('id').single());
    await q(sb.from('treinos').insert({ rotina_id: r.id, ordem: 0, nome: 'Treino 1' }));
    location.hash = '#/rotina/' + r.id;
  };
}
