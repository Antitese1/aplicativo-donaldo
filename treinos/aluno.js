import { icon } from '../shared/ui.js';
import { header, shortcut, weekly } from '../modules/student/home.js';
// App do aluno: login por convite, treino do dia, registro de carga, ranking e suporte no WhatsApp
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from '../config.js';
import { APP_NOME, WHATSAPP_SUPORTE, INSTAGRAM } from './app-config.js';
import { NOME_VARIANTE, avaliaAgachamentoTreino, NOTA_TXT, resumoParaSalvar } from './agacha.js?v=202612122130';
import { tipoCorrecao, ATIVOS, analisaSerie, resumoSerie, NOME_TIPO, COMO_FILMAR } from './correcao.js?v=202612171500';
// ?testes=1 no endereço libera, só neste celular, as análises que ainda estão sendo calibradas
try { const u = new URLSearchParams(location.search).get('testes'); if (u === '1') localStorage.setItem('s12-testes', '1'); if (u === '0') localStorage.removeItem('s12-testes'); } catch {}
const modoTeste = (() => { try { return localStorage.getItem('s12-testes') === '1'; } catch { return false; } })();
const temAnalise = (nome) => { const t = tipoCorrecao(nome); return !!t && (ATIVOS.includes(t.tipo) || modoTeste || !!aluno?.testes); }; // testes: liberado pelo personal na ficha

// tipo do link que veio por e-mail (convite ou recuperar senha); lido antes do supabase limpar o endereço
const H = new URLSearchParams(location.hash.slice(1));
let linkTipo = H.get('type');
const linkErro = H.get('error_description');
// link seguro (WhatsApp): o código só é usado quando o aluno toca em "Salvar senha", então a prévia do WhatsApp não gasta o link
let linkHash = H.get('th');
if (linkHash) { linkTipo = H.get('t') === 'invite' ? 'invite' : 'recovery'; history.replaceState(null, '', location.pathname); }
// link de 7 dias (WhatsApp): código nosso, trocado pelo código do Supabase só ao salvar a senha
let linkCodigo = H.get('c');
let linkEmail = '';
// navegador de dentro do WhatsApp/Instagram/Facebook: no iPhone às vezes não deixa digitar a senha
const dentroDeApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/i.test(navigator.userAgent);
const avisoApp = () => dentroDeApp ? `<p class="aviso-app">Não consegue digitar? Toque em <b>⋯</b> no canto da tela e escolha <b>Abrir no navegador</b> (Safari ou Chrome).</p>` : '';
if (linkCodigo) history.replaceState(null, '', location.pathname);
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 's12-aluno', persistSession: true, detectSessionInUrl: true } });

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const main = $('#main');
for (const [route, symbol] of Object.entries({ inicio: 'home', treinos: 'weights', perfil: 'user' })) {
  $(`#nav [data-r="${route}"] span`).innerHTML = icon(symbol, 21);
}
const TZ = 'America/Sao_Paulo';
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ });
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().slice(0, 2).join('/') : '');
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const PONTOS = [0, 20, 35, 50, 70, 85, 100];
const pontos = (d) => PONTOS[Math.min(d, 6)];
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const fmtKg = (n) => (n >= 1000 ? (n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' t' : Math.round(n).toLocaleString('pt-BR') + ' kg');
const primeiro = (n) => String(n || '').split(' ')[0];
document.title = APP_NOME;

let aluno = null, rotina = null, aerobico = null, treinos = [], sessoes = [], instalar = null, extras = [], arquivos = [], avaliacao = null, fotos = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instalar = e; });

// ---------------- utilidades ----------------
function toast(t, ms = 2800) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role','status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), ms); }
async function q(p) { const { data, error } = await p; if (error) { toast('Erro: ' + error.message, 4000); throw error; } return data; }
function modal(html, cls = '') {
  const f = document.createElement('div'); f.className = 'fundo';
  f.innerHTML = `<div class="modal ${cls}">${html}</div>`;
  f.addEventListener('mousedown', (e) => { if (e.target === f && !f.querySelector('#salva:disabled')) f.remove(); });
  document.body.append(f); return f;
}
const ytId = (u) => { const m = String(u || '').match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : null; };
const ehArquivo = (u) => /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(String(u || ''));
const ehImagem = (u) => /\.(jpe?g|png|gif|webp)(\?|#|$)/i.test(String(u || ''));
const thumb = (u) => { if (ehImagem(u)) return `<img class="thumb" src="${esc(u)}" alt="Ver imagem" data-img="${esc(u)}" loading="lazy">`; if (ehArquivo(u)) return `<div class="thumb arq" data-arq="${esc(u)}" role="button" aria-label="Ver vídeo"><video src="${esc(u)}#t=1" preload="metadata" muted playsinline></video><span>▶</span></div>`; const id = ytId(u); return id ? `<img class="thumb" src="https://img.youtube.com/vi/${id}/mqdefault.jpg" alt="Ver vídeo" data-video="${id}">` : '<div class="thumb vazio">sem<br>vídeo</div>'; };
document.addEventListener('click', (e) => {
  const im = e.target.closest('[data-img]');
  if (im) { e.preventDefault(); e.stopPropagation(); const m = modal(`<img src="${esc(im.dataset.img)}" alt="" style="display:block;width:100%;max-height:72vh;object-fit:contain;border-radius:14px;background:#000"><button class="btn sec larg" data-n>Fechar</button>`); $('[data-n]', m).onclick = () => m.remove(); return; }
  const a = e.target.closest('[data-arq]');
  if (a) {
    e.preventDefault(); e.stopPropagation();
    const m = modal(`<video class="vid-arq" src="${esc(a.dataset.arq)}" controls autoplay playsinline></video><button class="btn sec larg" data-n>Fechar</button>`);
    $('[data-n]', m).onclick = () => m.remove(); return;
  }
  const v = e.target.closest('[data-video]'); if (!v) return;
  e.preventDefault(); e.stopPropagation();
  const m = modal(`<div class="video h"><iframe src="https://www.youtube-nocookie.com/embed/${v.dataset.video}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe></div><button class="btn sec larg" data-n>Fechar</button>`);
  $('[data-n]', m).onclick = () => m.remove();
}, true);
const zapLink = (txt) => `https://wa.me/${WHATSAPP_SUPORTE}?text=${encodeURIComponent(txt)}`;
function nSeries(s) {
  s = String(s || '').trim();
  const m = s.match(/^(\d+)\s*x/i); if (m) return +m[1];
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
function repsCurto(r) {
  let t = String(r || '').trim(); if (!t) return '';
  const par = t.match(/\(([^)]*\d[^)]*)\)/); if (par) t = par[1];
  t = t.replace(/(\d+)\s+a\s+(\d+)/g, '$1-$2'); // "10 a 12 reps" → "10-12R"
  t = t.replace(/^\s*\d+\s*x\s*/i, '').replace(/\s*(repeti[cç][oõ]es|reps?)\b\.?/gi, 'R').replace(/\s*(segundos|seg|s)\b\.?/gi, 's');
  t = t.replace(/(\d+)(?![\dRs]|\s*-\s*\d)/g, '$1R').replace(/\s+/g, ' ').trim();
  return t;
}
const kgTxt = (c) => (c == null || c === '' ? '—' : String(c).replace('.', ',') + 'kg');
// "Última vez" no formato do método: pirâmide = cada série; reps iguais (séries múltiplas) = uma vez só
function antTxt(linhas, antS) {
  const feitas = (antS || []).map((x, i) => ({ ...x, i })).filter((x) => x.feita && x.carga != null);
  if (!feitas.length) return '';
  const rot = (i) => repsCurto((linhas[i] ?? linhas[linhas.length - 1] ?? {}).reps) || (i + 1) + 'ª';
  const rots = feitas.map((x) => rot(x.i));
  if (rots.every((r) => r === rots[0])) {
    return `${rots[0]}: ${kgTxt(feitas[feitas.length - 1].carga)}`; // séries múltiplas: uma vez só, carga da última série
  }
  return feitas.map((x, k) => `${rots[k]}: ${kgTxt(x.carga)}`).join(', ');
}
const repsTxt = (r) => (/^\d+(\s*-\s*\d+)?$/.test(String(r || '').trim()) ? String(r).trim() + ' reps' : String(r || '').trim());
const metaDe = (te, i) => { const l = linhasDe(te); return (l[i] ?? l[l.length - 1] ?? {}).reps || ''; };
function repsPrescritas(s, n) {
  s = String(s || '').trim();
  if (/^\d+(\s*-\s*\d+)+$/.test(s)) return s.split('-').map((x) => +x.trim());
  const m = s.match(/x\s*(\d+)/i);
  return Array(n).fill(m ? +m[1] : null);
}
function segundos(t) { // "60s", "1min", "1'30", "90" → segundos
  t = String(t || '').toLowerCase().replace(',', '.');
  let m = t.match(/(\d+(?:\.\d+)?)\s*(?:min|m\b|')\s*(\d+)?/);
  if (m) return Math.round(+m[1] * 60 + (+m[2] || 0));
  m = t.match(/(\d+)/); return m ? +m[1] : 0;
}
function semanaDe(dia) {
  const d = new Date(dia + 'T12:00:00'), dow = (d.getDay() + 6) % 7;
  return [...Array(7)].map((_, i) => { const x = new Date(d); x.setDate(d.getDate() - dow + i); return x.toLocaleDateString('sv-SE'); });
}
function grupos(itens) { const g = []; itens.forEach((it, i) => { if (i && itens[i - 1].combinado) g[g.length - 1].push(it); else g.push([it]); }); return g; }
const nomeCombo = (n) => (n === 2 ? 'Bi-set' : n === 3 ? 'Tri-set' : 'Circuito') + ' · alterne esses exercícios';

// ---------------- entrada ----------------
function telaLogin(msg = '') {
  esconde();
  main.innerHTML = `<div style="margin-top:8vh"><div class="topo"><div class="logo">S12</div><h1>${esc(APP_NOME)}</h1></div>
    <p>Entre com o e-mail e a senha que você criou pelo convite.</p>
    ${avisoApp()}
    <form class="card" id="fl" autocomplete="on"><label>E-mail<input id="e" name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" autocorrect="off"></label>
    <label>Senha<input id="s" name="password" type="password" autocomplete="current-password"></label>
    <button class="btn pri larg" id="ir" type="submit">Entrar</button>
    <button class="link" id="esq">Esqueci minha senha</button>
    <div class="erro" id="x">${esc(msg)}</div></form>
    <p style="font-size:13.5px">Ainda não tem acesso? Peça o convite ao seu personal. <a class="link" href="${zapLink('Olá! Quero acessar o ' + APP_NOME + '.')}" target="_blank" rel="noopener">Falar no WhatsApp</a></p></div>`;
  const ir = async () => {
    $('#x').textContent = ''; $('#ir').disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: $('#e').value.trim().toLowerCase(), password: $('#s').value });
    $('#ir').disabled = false;
    if (error) { $('#x').textContent = /invalid/i.test(error.message) ? 'E-mail ou senha incorretos.' : error.message; return; }
    carrega();
  };
  $('#fl').onsubmit = (e) => { e.preventDefault(); ir(); };
  $('#esq').type = 'button';
  $('#esq').onclick = async () => {
    // sem e-mail: o personal manda um link novo pelo WhatsApp (mais confiável que o e-mail)
    const email = $('#e').value.trim().toLowerCase();
    window.open(zapLink('Olá! Esqueci minha senha do ' + APP_NOME + '.' + (email ? ' Meu e-mail: ' + email : '') + ' Pode me mandar um link novo?'), '_blank');
    $('#x').className = 'okmsg';
    $('#x').textContent = 'Abrimos o WhatsApp do seu personal. Ele vai te mandar um link para criar uma nova senha.';
  };
}
function telaSenha() {
  esconde();
  const novo = linkTipo === 'invite';
  main.innerHTML = `<div style="margin-top:8vh"><div class="topo"><div class="logo">S12</div><h1>${novo ? 'Bem-vindo(a)!' : 'Nova senha'}</h1></div>
    <p>${novo ? 'Crie sua senha para entrar no app. Ela será usada sempre que você entrar.' : 'Crie uma nova senha para sua conta.'}</p>
    ${avisoApp()}
    <form class="card" id="fs" autocomplete="on">${linkEmail ? `<label>Seu e-mail de acesso<input id="em" name="email" type="email" autocomplete="username" value="${esc(linkEmail)}" readonly></label>` : ''}
    <label>Senha (mínimo 6 caracteres)<input id="s1" name="new-password" type="password" autocomplete="new-password"></label>
    <label>Repita a senha<input id="s2" name="confirm-password" type="password" autocomplete="new-password"></label>
    <button class="btn pri larg" id="ok" type="submit">Salvar senha e entrar</button><div class="erro" id="x"></div></form></div>`;
  $('#fs').onsubmit = async (ev) => {
    ev.preventDefault();
    const a = $('#s1').value, b = $('#s2').value;
    if (a.length < 6) return ($('#x').textContent = 'A senha precisa ter pelo menos 6 caracteres.');
    if (a !== b) return ($('#x').textContent = 'As duas senhas não são iguais.');
    $('#ok').disabled = true;
    if (linkCodigo) {
      const { data: r } = await sb.functions.invoke('acesso-aluno', { body: { codigo: linkCodigo } });
      if (!r?.th) { $('#ok').disabled = false; return ($('#x').textContent = 'Este link expirou ou já foi usado. Peça um novo link ao seu personal.'); }
      linkHash = r.th; linkTipo = r.tipo; linkCodigo = null;
    }
    if (linkHash) {
      const v = await sb.auth.verifyOtp({ token_hash: linkHash, type: linkTipo });
      if (v.error) { $('#ok').disabled = false; return ($('#x').textContent = 'Este link expirou ou já foi usado. Peça um novo link ao seu personal.'); }
      linkHash = null;
    }
    const { error } = await sb.auth.updateUser({ password: a });
    $('#ok').disabled = false;
    if (error) return ($('#x').textContent = /same|different/i.test(error.message) ? 'Use uma senha diferente da anterior.' : error.message);
    linkTipo = null; history.replaceState(null, '', location.pathname + '#/inicio');
    toast('Senha criada! Guarde ela para as próximas vezes.'); carrega();
  };
}
function esconde() { $('#nav').classList.add('oculto'); $('#zap').classList.add('oculto'); }

async function carrega() {
  aluno = await q(sb.rpc('vincula_aluno'));
  if (!aluno) {
    const { data } = await sb.auth.getUser();
    esconde();
    main.innerHTML = `<div style="margin-top:10vh" class="card"><h2>Cadastro não encontrado</h2><p style="margin-top:8px">O e-mail <b>${esc(data.user?.email || '')}</b> não está ligado a nenhum aluno. Peça ao seu personal para conferir o e-mail no cadastro.</p>
      <a class="btn ok larg" href="${zapLink('Olá! Não consigo acessar o app com o e-mail ' + (data.user?.email || ''))}" target="_blank" rel="noopener">Falar no WhatsApp</a><button class="btn sec larg" id="sair">Sair</button></div>`;
    $('#sair').onclick = sai; return;
  }
  const [rots, ses] = await Promise.all([
    q(sb.from('rotinas').select('id,nome,objetivo,orientacoes,inicio,fim,criado_em,tipo,modo,ocultar_vencida,ocultar_antes,treinos(id,ordem,nome,grupo,orientacoes,dias,treino_exercicios(id,ordem,combinado,series,carga,intervalo,observacao,linhas,metodo,video_url,alternativos,exercicios(id,nome,grupo_muscular,video_url,instrucoes)))').eq('aluno_id', aluno.id).eq('ativa', true).order('criado_em', { ascending: false })),
    q(sb.from('sessoes').select('id,data,treino_id,treino_nome,treino_grupo,volume_kg,feitos,total_exercicios,conta,concluida_em,esforco,bonus_cargas,bonus_recordes,recordes,duracao_min').eq('aluno_id', aluno.id).order('concluida_em', { ascending: false }).limit(150)),
  ]);
  // opções da rotina: esconder depois de vencer / antes de começar
  const visivel = (r) => !(r.ocultar_antes && r.inicio && r.inicio > hoje()) && !(r.ocultar_vencida && r.fim && r.fim < hoje());
  rotina = rots.find((r) => r.tipo !== 'aerobico' && visivel(r)) || null;
  aerobico = rots.find((r) => r.tipo === 'aerobico' && visivel(r)) || null;
  if (aerobico) aerobico.treinos.sort((a, b) => a.ordem - b.ordem);
  treinos = (rotina?.treinos || []).sort((a, b) => a.ordem - b.ordem);
  treinos.forEach((t) => t.treino_exercicios.sort((a, b) => a.ordem - b.ordem));
  sessoes = ses;
  // treinos extras: hoje e próximos 7 dias (os de hoje ficam em destaque no Início)
  const ate = new Date(new Date(hoje() + 'T12:00').getTime() + 7 * 864e5).toLocaleDateString('sv-SE');
  extras = await sb.from('treinos_extras').select('id,data,nome,instrucoes,video_url,feito_em').eq('aluno_id', aluno.id).gte('data', hoje()).lte('data', ate).order('data').then((r) => r.data || []);
  [avaliacao, arquivos] = await Promise.all([minhaAvaliacao(),
    sb.from('arquivos_aluno').select('id,nome,caminho,tamanho').eq('aluno_id', aluno.id)
      .order('criado_em', { ascending: false }).then(({ data }) => data || [], () => []),
    carregaFotos()]);
  $('#zap').href = zapLink(`Olá! Aqui é ${aluno.nome}. `); $('#insta').href = INSTAGRAM;
  if (/access_token|error/.test(location.hash)) history.replaceState(null, '', location.pathname + '#/inicio');
  rota();
}
// avaliação física: mesmo cadastro do app de avaliação (link com o token do aluno)
async function minhaAvaliacao() {
  try {
    const { data: al } = await sb.from('alunos').select('token').eq('id', aluno.id).single();
    if (!al?.token) return null;
    const { data: r } = await sb.rpc('aluno_por_token', { p_token: al.token });
    const vs = r?.avaliacoes || [];
    return { token: al.token, ult: vs[vs.length - 1] || null };
  } catch { return null; }
}
// ---------------- fotos de progresso (lembrete todo mês) ----------------
const POSES = [['frente', 'De frente'], ['lado', 'De lado'], ['costas', 'De costas']];
async function carregaFotos() {
  // fotos = null: recurso ainda não ativado no servidor (o card some)
  const { data, error } = await sb.from('fotos_progresso').select('id,data,pose,caminho,peso_kg').eq('aluno_id', aluno.id).order('data', { ascending: false }).limit(90);
  fotos = error ? null : data || [];
}
const diasDesde = (d) => Math.round((new Date(hoje() + 'T12:00') - new Date(d + 'T12:00')) / 864e5);
async function comprime(f) {
  try {
    const img = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || f), 'image/jpeg', 0.82));
  } catch { return f; } // formato que o navegador não abre (ex.: HEIC): envia como veio
}
async function telaFotos(de) {
  await carregaFotos();
  if (fotos == null) { location.hash = '#/inicio'; return; }
  const datas = [...new Set(fotos.map((f) => f.data))];
  const urls = {};
  if (fotos.length) { const { data } = await sb.storage.from('progresso').createSignedUrls(fotos.map((f) => f.caminho), 3600); (data || []).forEach((u) => { if (u.signedUrl) urls[u.path] = u.signedUrl; }); }
  const img = (f) => (f && urls[f.caminho] ? `<img src="${esc(urls[f.caminho])}" alt="${f.pose}" data-zoom style="width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:12px;cursor:zoom-in">` : '<div style="aspect-ratio:3/4;border-radius:12px;background:var(--card2)"></div>');
  const doDia = (d) => fotos.filter((f) => f.data === d);
  const peso = (d) => doDia(d).find((f) => f.peso_kg != null)?.peso_kg;
  const grade = (d) => `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px">${POSES.map(([p]) => img(doDia(d).find((f) => f.pose === p))).join('')}</div>`;
  const prim = datas[datas.length - 1], ult = datas[0];
  const novo = {};
  main.innerHTML = `${de === 'aval' && avaliacao ? `<a class="link" href="/?a=${encodeURIComponent(avaliacao.token)}&de=treino">‹ Voltar à avaliação física</a>` : '<a class="link" href="#/inicio">‹ Início</a>'}<h1>Fotos de progresso</h1>
    <div class="card"><h2>${datas.length ? 'Fotos deste mês' : 'Suas primeiras fotos'}</h2>
      <p style="font-size:13.5px;margin-top:6px">Mesmo lugar, mesma luz e roupa justa (ou de treino). Celular na altura do umbigo, a uns 2 metros, corpo inteiro aparecendo. Só você e seu personal veem.</p>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">${POSES.map(([p, nm]) => `<label class="foto-btn" style="margin:0;text-align:center;cursor:pointer;padding:8px"><span id="pv-${p}" style="display:block;aspect-ratio:3/4;border-radius:10px;background:var(--card2);display:grid;place-items:center;font-size:26px;overflow:hidden">📷</span><small style="display:block;margin-top:6px;font-weight:700">${nm}</small><input type="file" accept="image/*" data-pose="${p}" hidden></label>`).join('')}</div>
      <label style="display:block;margin-top:12px;font-size:13px;color:var(--sub)">Peso de hoje (opcional)<input id="ft-peso" inputmode="decimal" placeholder="Ex.: 72,5" style="margin-top:6px"></label>
      <button class="btn pri larg" id="ft-salva" style="margin-top:12px">Salvar fotos</button></div>
    ${datas.length >= 2 ? `<div class="card"><h2>Antes e agora</h2><p style="font-size:13px;margin-top:4px">${dataBR(prim)}${peso(prim) ? ' · ' + String(peso(prim)).replace('.', ',') + ' kg' : ''} → ${dataBR(ult)}${peso(ult) ? ' · ' + String(peso(ult)).replace('.', ',') + ' kg' : ''}</p>
      ${POSES.map(([p, nm]) => `<small style="display:block;margin-top:10px;color:var(--sub);font-weight:700">${nm}</small><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px">${img(doDia(prim).find((f) => f.pose === p))}${img(doDia(ult).find((f) => f.pose === p))}</div>`).join('')}</div>` : ''}
    ${datas.map((d) => `<div class="card"><div class="sw"><h2>${dataBR(d)}${d.slice(0, 4) !== hoje().slice(0, 4) ? '/' + d.slice(0, 4) : ''}</h2><small style="color:var(--sub)">${peso(d) ? String(peso(d)).replace('.', ',') + ' kg' : ''}</small></div>${grade(d)}</div>`).join('')}`;
  $$('[data-pose]').forEach((inp) => inp.onchange = () => {
    const f = inp.files[0]; if (!f) return; novo[inp.dataset.pose] = f;
    const el = $('#pv-' + inp.dataset.pose); el.innerHTML = `<img src="${URL.createObjectURL(f)}" alt="" style="width:100%;height:100%;object-fit:cover">`;
  });
  $$('[data-zoom]').forEach((im) => im.onclick = () => { const m = modal(`<img src="${esc(im.src)}" alt="" style="display:block;width:100%;max-height:80vh;object-fit:contain;border-radius:12px"><button class="btn sec larg" data-f>Fechar</button>`); $('[data-f]', m).onclick = () => m.remove(); });
  $('#ft-salva').onclick = async (e) => {
    const poses = Object.keys(novo); if (!poses.length) return toast('Escolha pelo menos uma foto.');
    const pk = parseFloat($('#ft-peso').value.replace(',', '.')), peso_kg = pk > 20 && pk < 400 ? pk : null;
    const b = e.currentTarget; b.disabled = true; b.textContent = 'Enviando…';
    try {
      for (const p of poses) {
        const arq = await comprime(novo[p]), ext = arq.type === 'image/jpeg' ? 'jpg' : (novo[p].name.split('.').pop() || 'jpg').toLowerCase();
        const caminho = `${aluno.id}/${hoje()}-${p}-${Date.now()}.${ext}`;
        const up = await sb.storage.from('progresso').upload(caminho, arq, { contentType: arq.type || 'image/jpeg' });
        if (up.error) throw up.error;
        await q(sb.from('fotos_progresso').insert({ aluno_id: aluno.id, pose: p, caminho, peso_kg }));
      }
      toast('Fotos salvas! 📸 Seu personal já pode ver.'); telaFotos(de);
    } catch (err) { toast('Não foi possível enviar: ' + (err.message || err), 4000); b.disabled = false; b.textContent = 'Salvar fotos'; }
  };
}
async function sai() { await sb.auth.signOut(); aluno = null; location.hash = ''; telaLogin(); }

function rota() {
  if (!aluno) return;
  const [r, id] = location.hash.replace(/^#\/?/, '').split('/');
  main.dataset.view = r || 'inicio';
  $$('.fundo').forEach((modal) => modal.remove());
  const treinando = r === 'treinar';
  $('#nav').classList.toggle('oculto', treinando);
  $$('#nav a[data-r]').forEach((a) => {
    const active = a.dataset.r === (r === 'aerobico' ? 'treinos' : r || 'inicio');
    a.classList.toggle('sel', active);
    if (active) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
  });
  if (!treinando) paraDescanso();
  scrollTo(0, 0);
  if (r === 'treinos') telaTreinos();
  else if (r === 'treinar') telaTreinar(id);
  else if (r === 'ranking') telaRanking();
  else if (r === 'aerobico') telaAerobico(id);
  else if (r === 'perfil') telaPerfil();
  else if (r === 'fotos') telaFotos(id);
  else if (r === 'evolucao') telaEvolucao();
  else if (r === 'orientacoes') telaOrientacoes();
  else if (r === 'arquivos') showFiles();
  else if (r === 'extras') telaExtras();
  else telaInicio();
}
addEventListener('hashchange', rota);

// ---------------- início ----------------
const contaHoje = () => sessoes.some((s) => s.data === hoje() && s.conta);
// modo "dia da semana": dias 1=Seg … 7=Dom
const diaSem = (d = hoje()) => new Date(d + 'T12:00').getDay() || 7;
const porSemana = () => rotina?.modo === 'semana';
function treinoDoDia(d = hoje()) { return treinos.find((t) => (t.dias || []).includes(diaSem(d))) || null; }
function proximoDia() { // próximo dia (a partir de amanhã) que tem treino marcado
  for (let k = 1; k <= 7; k++) { const d = new Date(new Date(hoje() + 'T12:00').getTime() + k * 864e5).toLocaleDateString('sv-SE'); const t = treinoDoDia(d); if (t) return { t, d }; }
  return null;
}
function proximoTreino() {
  if (!treinos.length) return null;
  if (porSemana()) return contaHoje() ? (proximoDia()?.t || null) : treinoDoDia();
  const ids = new Set(treinos.map((t) => t.id));
  const ult = sessoes.find((s) => ids.has(s.treino_id));
  if (!ult) return treinos[0];
  return treinos[(treinos.findIndex((t) => t.id === ult.treino_id) + 1) % treinos.length];
}
function resumoSemana() {
  const dias = semanaDe(hoje()), feitos = new Set(sessoes.filter((s) => s.conta).map((s) => s.data));
  const n = dias.filter((d) => feitos.has(d)).length;
  const daSemana = (ds) => sessoes.filter((s) => s.conta && ds.includes(s.data));
  const antes = semanaDe(new Date(new Date(dias[0] + 'T12:00').getTime() - 7 * 864e5).toLocaleDateString('sv-SE'));
  const estas = daSemana(dias), volA = daSemana(antes).reduce((a, s) => a + (+s.volume_kg || 0), 0), volE = estas.reduce((a, s) => a + (+s.volume_kg || 0), 0);
  const cargas = estas.reduce((a, s) => a + (s.bonus_cargas || 0), 0), recs = estas.reduce((a, s) => a + (s.bonus_recordes || 0), 0);
  const evo = volA > 0 && volE > volA ? 10 : 0, freq = pontos(n);
  return { dias, feitos, n, freq, cargas, recs, evo, pts: freq + cargas + recs + evo, volA, volE };
}
const saudacao = () => { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; };
// situação da avaliação física (aparece no botão do Início)
function statusAval() {
  if (!avaliacao) return null;
  const u = avaliacao.ult, falta = u?.reavaliar_em ? diasDesde(u.reavaliar_em) * -1 : null;
  const fUlt = fotos?.[0]?.data || null, fotoVence = fotos != null && (fUlt == null || diasDesde(fUlt) >= 30);
  const url = `/?a=${encodeURIComponent(avaliacao.token)}&de=treino${fotos != null ? '&fotos=' + (fUlt || '0') : ''}`;
  if (!u) return { url, txt: 'Faça a sua primeira', alerta: true };
  if (u.status === 'em_andamento') return { url, txt: 'Continue de onde parou', alerta: true };
  if (falta != null && falta <= 0) return { url, txt: 'Reavaliação liberada', alerta: true };
  if (fotoVence) return { url, txt: 'Hora das fotos do mês', alerta: true };
  return { url, txt: falta != null ? `Próxima em ${falta} dia${falta === 1 ? '' : 's'}` : 'Ver resultado', alerta: false };
}
function showFiles() {
  main.innerHTML = `<a class="icon-link" href="#/inicio">${icon('back')} Início</a>
    <h1>Meus arquivos</h1><p>Enviados pelo seu personal</p>
    ${arquivos.map((file, index) => `<button type="button" class="linha" data-file="${index}">
      ${icon('folder')}<span class="nm"><b>${esc(file.nome)}</b>
      <small>${file.tamanho ? Math.ceil(file.tamanho / 1024) + ' KB · ' : ''}Baixar arquivo</small></span>${icon('download')}</button>`).join('') || '<p class="vazio">Nenhum arquivo disponível.</p>'}`;
  $$('[data-file]').forEach((button) => button.onclick = async () => {
    const file = arquivos[Number(button.dataset.file)];
    button.disabled = true;
    try {
      const { data, error } = await sb.storage.from('arquivos').createSignedUrl(file.caminho, 60, { download: file.nome });
      if (error || !data?.signedUrl) throw new Error();
      const link = document.createElement('a');
      link.download = file.nome;
      link.href = data.signedUrl;
      link.click();
    } catch { toast('Não foi possível baixar. Tente novamente.'); }
    finally { button.disabled = false; }
  });
}
function telaInicio() {
  const prox = proximoTreino(), rasc = lerRascunho(), sem = resumoSemana();
  const emAndamento = rasc && treinos.find((t) => t.id === rasc.treino_id);
  const venc = rotina?.fim ? Math.round((new Date(rotina.fim + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5) : null;
  const av = statusAval(), hj = hoje();
  const extraHoje = extras.find((x) => x.data === hj && !x.feito_em);
  const date = new Date().toLocaleDateString('pt-BR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });
  main.innerHTML = `${header(esc(APP_NOME), esc(aluno.nome), saudacao() + ', ' + esc(primeiro(aluno.nome)), date[0].toUpperCase() + date.slice(1))}
    <div class="student-overview"><div>
    ${rotina && treinos.length && !prox && !emAndamento && porSemana() ? `<div class="card hero"><small>Hoje</small><h2>Dia de descanso</h2><p>${proximoDia() ? 'Próximo treino: ' + esc(proximoDia().t.nome) + ' (' + DIAS[diaSem(proximoDia().d) - 1] + ')' : 'Seu personal ainda não marcou os dias.'}</p>
      <a class="link" href="#/treinos">Quer treinar mesmo assim? Escolher um treino</a></div>` : !rotina || (!prox && !emAndamento) ? `<div class="card"><h2>Seu treino ainda não foi liberado</h2><p style="margin-top:6px">Assim que seu personal liberar, ele aparece aqui.</p></div>` : `
    <div class="card hero"><small>${emAndamento ? 'Treino em andamento' : contaHoje() ? 'Hoje você já treinou ✓ · Próximo treino' + (porSemana() && proximoDia() ? ' (' + DIAS[diaSem(proximoDia().d) - 1] + ')' : '') : 'Treino de hoje'}</small>
      <h2>${esc((emAndamento || prox).nome)}</h2><p>${esc((emAndamento || prox).grupo || '')} · ${(emAndamento || prox).treino_exercicios.length} exercícios</p>
      <a class="btn pri larg" href="#/treinar/${(emAndamento || prox).id}">${emAndamento ? 'Continuar treino' : 'Começar treino'} ${icon('arrow')}</a>
      <a class="link" href="#/treinos">Escolher outro treino</a></div>`}
    </div>${weekly(sem, hj, DIAS)}</div>
    ${venc != null && venc <= 7 ? `<div class="card" style="border-color:var(--alerta)"><p style="color:var(--alerta)">${venc < 0 ? 'Seu treino venceu.' : `Seu treino vence em ${venc} dia${venc === 1 ? '' : 's'}.`} Fale com o suporte para renovar.</p></div>` : ''}
    <h2 class="student-title">Acesso rápido</h2>
    <div class="student-links">
      ${shortcut('weights', 'Treinos', rotina ? `${treinos.length} treino${treinos.length === 1 ? '' : 's'}` : 'Aguardando', 'href="#/treinos"')}
      ${rotina ? shortcut('chat', 'Personal online', 'Dúvidas sobre o treino', 'type="button" data-duvida') : shortcut('chat', 'Fale com o personal', 'WhatsApp', `href="${zapLink(`Olá! Aqui é ${aluno.nome}. `)}" target="_blank" rel="noopener"`)}
      ${av ? shortcut('form', 'Avaliação física', av.txt, `href="${av.url}"`, av.alerta) : ''}
      ${aerobico && aerobico.treinos.length ? shortcut('heart', 'Aeróbico', feitoAerHoje() ? 'Feito hoje ✓' : `${aerobico.treinos.length} opç${aerobico.treinos.length === 1 ? 'ão' : 'ões'}`, 'href="#/aerobico"') : ''}
      ${shortcut('chart', 'Minha evolução', 'Semana, mês e recordes', 'href="#/evolucao"')}
      ${rotina?.orientacoes ? shortcut('note', 'Orientações', 'Do seu personal', 'href="#/orientacoes"') : ''}
      ${arquivos.length ? shortcut('folder', 'Meus arquivos', arquivos.length === 1 ? '1 arquivo' : arquivos.length + ' arquivos', 'href="#/arquivos"') : ''}
      ${extras.length ? shortcut('plus', 'Treino extra', extraHoje ? 'Tem um para hoje!' : extras.some((x) => x.data === hj) ? 'Feito hoje ✓' : 'Próximos dias', 'href="#/extras"', !!extraHoje) : ''}
    </div>`;
}
function telaEvolucao() {
  const sem = resumoSemana();
  main.innerHTML = `<a class="link" href="#/inicio">‹ Início</a><h1>Minha evolução</h1>
    <div class="card"><h2>Sua semana</h2>
      <div class="semana">${sem.dias.map((d, i) => `<div class="dia ${sem.feitos.has(d) ? 'feito' : ''} ${d === hoje() ? 'hoje' : ''}">${DIAS[i]}<i>${sem.feitos.has(d) ? '✓' : +d.slice(8)}</i></div>`).join('')}</div>
      <div class="pts"><div><b>${sem.n}</b><small>dia${sem.n === 1 ? '' : 's'} treinado${sem.n === 1 ? '' : 's'}</small></div><div><b>${sem.pts}</b><small>pontos na semana</small></div></div>
      <div class="pts-det"><span>📅 Frequência <b>${sem.freq}</b></span><span>📝 Cargas <b>${sem.cargas}</b></span><span>🏆 Recordes <b>${sem.recs}</b></span><span>📈 Evolução <b>${sem.evo}</b></span></div>
      <p style="font-size:12.5px;margin-top:10px">${sem.n >= 6 ? 'Semana completa! Descanse 1 dia.' : `Treinando mais 1 dia, a frequência vai para ${pontos(sem.n + 1)} pontos.`}${sem.volA > 0 && !sem.evo ? ` Faltam ${fmtKg(sem.volA - sem.volE + 1)} de volume para ganhar +10 de evolução.` : ''}</p>
      <a class="link" href="#/ranking" style="font-size:12.5px">Como ganhar pontos ›</a></div>
    <div class="card" id="mes-evo"><h2>Seu mês</h2><p class="vazio">Carregando…</p></div>`;
  cardMes();
}
function telaOrientacoes() {
  if (!rotina?.orientacoes) { location.hash = '#/inicio'; return; }
  main.innerHTML = `<a class="link" href="#/inicio">‹ Início</a><h1>Orientações</h1><p>${esc(rotina.nome || '')}</p>
    <div class="card"><p style="white-space:pre-line">${esc(rotina.orientacoes)}</p></div>`;
}
function telaExtras() {
  main.innerHTML = `<a class="link" href="#/inicio">‹ Início</a><h1>Treinos extras</h1>${cardExtras() || '<div class="card"><p>Nenhum treino extra nos próximos dias.</p></div>'}`;
  $$('[data-extra]').forEach((b) => b.onclick = async () => {
    const x = extras.find((e) => e.id === b.dataset.extra), feito = !x.feito_em;
    b.disabled = true; await q(sb.rpc('marca_extra', { p_id: x.id, p_feito: feito }));
    x.feito_em = feito ? new Date().toISOString() : null; if (feito) toast('Treino extra concluído! 💪'); telaExtras();
  });
}
function cardExtras() {
  const hj = extras.filter((x) => x.data === hoje()), prox = extras.filter((x) => x.data > hoje());
  if (!hj.length && !prox.length) return '';
  const diaTxt = (d) => { const n = Math.round((new Date(d + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5); return n === 1 ? 'Amanhã' : DIAS[(new Date(d + 'T12:00').getDay() || 7) - 1] + ' ' + dataBR(d); };
  return hj.map((x) => `<div class="card extra"><small>⭐ Treino extra de hoje</small><h2>${esc(x.nome)}</h2>
      ${x.instrucoes ? `<p style="white-space:pre-line;margin-top:6px">${esc(x.instrucoes)}</p>` : ''}
      ${ytId(x.video_url) ? `<div style="margin-top:10px">${thumb(x.video_url)}</div>` : ''}
      <button class="btn ${x.feito_em ? 'sec' : 'pri'} larg" data-extra="${x.id}" style="margin-top:12px">${x.feito_em ? 'Feito ✓ (toque para desmarcar)' : 'Marcar como feito'}</button></div>`).join('')
    + (prox.length ? `<div class="card"><h2>⭐ Próximos treinos extras</h2>${prox.map((x) => `<p style="margin-top:6px"><b>${diaTxt(x.data)}:</b> ${esc(x.nome)}</p>`).join('')}</div>` : '');
}
// ---------------- faixas e evolução do mês ----------------
const FAIXA = { branca: ['Faixa branca', 'iniciante'], roxa: ['Faixa roxa', 'intermediário'], preta: ['Faixa preta', 'avançado'] };
const ORDEM_FAIXA = ['branca', 'roxa', 'preta'];
// faixa amarrada (nó + duas pontas), na cor do nível
const noFaixa = (f) => `<svg class="faixa-svg f-${f}" viewBox="0 0 26 14" aria-label="${FAIXA[f][0]}" role="img"><path d="M1 1.5 11 5v4L1 12.5 3.5 7z"/><path d="M25 1.5 15 5v4l10 3.5L22.5 7z"/><rect x="10" y="3.6" width="6" height="6.8" rx="1.2"/></svg>`;
const chipFaixa = (f, curto) => !FAIXA[f] ? '' : curto ? noFaixa(f) : `<span class="faixa">${noFaixa(f)}${FAIXA[f][0]}</span>`;
const ton = (kg) => (kg >= 1000 ? (kg / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' t' : Math.round(kg) + ' kg');
async function cardMes() {
  const el = $('#mes-evo'); if (!el) return;
  let e; try { e = (await q(sb.rpc('minha_evolucao')))[0]; } catch { el.remove(); return; }
  if (!e || !$('#mes-evo')) { el.remove(); return; }
  const va = +e.vol_atual, vb = +e.vol_ant, da = e.dias_atual, db = e.dias_ant, pct = e.pct == null ? null : +e.pct;
  let msg;
  if (pct == null) msg = va > 0 ? 'Primeiro mês com cargas no app. A comparação com o mês anterior começa no mês que vem.' : 'Registre as cargas dos seus treinos para acompanhar sua evolução.';
  else if (pct >= 0) msg = `Você evoluiu <b>${pct}%</b> no volume em relação ao mesmo período do mês passado.${da > db ? ' Veio mais vezes: é assim que se evolui!' : ' Continue assim!'}`;
  else if (da < db) msg = `Seu volume caiu <b>${-pct}%</b>, e você treinou <b>${db - da} dia${db - da === 1 ? '' : 's'} a menos</b> que no mesmo período do mês passado. A frequência é o que mais pesa: tente não faltar.`;
  else msg = `Seu volume caiu <b>${-pct}%</b> mesmo sem faltar. Confira se está anotando a carga de todas as séries e, se a carga precisou baixar, fale com seu personal.`;
  el.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2>Seu mês</h2>${chipFaixa(e.faixa)}</div>
    <div class="pts"><div><b>${ton(va)}</b><small>levantados no mês</small></div><div><b>${da}</b><small>dia${da === 1 ? '' : 's'} treinado${da === 1 ? '' : 's'}</small></div></div>
    ${pct != null ? `<p style="font-size:13px;margin-top:6px;color:var(--sub)">Mesmo período do mês passado: ${ton(vb)} em ${db} dia${db === 1 ? '' : 's'}.</p>` : ''}
    <p style="margin-top:8px">${pct != null ? (pct >= 0 ? '📈 ' : '📉 ') : ''}${msg}</p>
    <p style="font-size:12.5px;margin-top:8px;color:var(--sub)">📝 Anote a carga de todas as séries: é com elas que medimos sua evolução (carga × repetições).</p>`;
  try {
    const k = 's12-faixa-' + aluno.id, antes = localStorage.getItem(k);
    if (antes && ORDEM_FAIXA.indexOf(e.faixa) > ORDEM_FAIXA.indexOf(antes)) {
      const m = modal(`<div style="text-align:center"><div class="faixa-grande">${noFaixa(e.faixa)}</div><h2>Parabéns! Agora você é ${FAIXA[e.faixa][0].toLowerCase()}!</h2>
        <p style="margin-top:8px">Seu tempo de treino e sua constância te levaram ao nível ${FAIXA[e.faixa][1]}. Seu personal já foi avisado.</p></div><button class="btn pri larg" data-n>Bora treinar!</button>`);
      $('[data-n]', m).onclick = () => m.remove();
    }
    localStorage.setItem(k, e.faixa);
  } catch {}
}

// ---------------- treinos ----------------
function telaTreinos() {
  const prox = proximoTreino();
  main.innerHTML = `<h1>Treinos</h1><p>${esc(rotina?.nome || '')}${rotina?.objetivo ? ' · ' + esc(rotina.objetivo) : ''}</p>
    ${aerobico && aerobico.treinos.length ? `<div class="seg"><a class="sel" href="#/treinos">🏋️ Musculação</a><a href="#/aerobico">🏃 Aeróbico</a></div>` : ''}
    ${treinos.map((t) => { const u = sessoes.find((s) => s.treino_id === t.id); return `<a class="linha" href="#/treinar/${t.id}"><div class="nm"><b>${esc(t.nome)}</b><small>${esc(t.grupo || '')} · ${t.treino_exercicios.length} exercícios${porSemana() && (t.dias || []).length ? ' · ' + t.dias.map((d) => DIAS[d - 1]).join(', ') : ''}${u ? ' · feito em ' + dataBR(u.data) : ''}</small></div>${prox && t.id === prox.id ? '<span class="tag azul">Próximo</span>' : ''}</a>`; }).join('') || '<div class="card"><p>Nenhum treino liberado ainda.</p></div>'}`;
}

// ---------------- aeróbico ----------------
const feitoAerHoje = () => !!aerobico && sessoes.some((s) => s.data === hoje() && aerobico.treinos.some((t) => t.id === s.treino_id));
function telaAerobico(id) {
  if (!aerobico) { location.hash = '#/inicio'; return; }
  const t = id && aerobico.treinos.find((x) => x.id === id);
  if (!t) {
    main.innerHTML = `<h1>Treinos</h1><div class="seg"><a href="#/treinos">🏋️ Musculação</a><a class="sel" href="#/aerobico">🏃 Aeróbico</a></div><p>${esc(aerobico.nome)}</p>
      ${aerobico.orientacoes ? `<div class="card"><h2>Instruções gerais</h2><p style="margin-top:6px;white-space:pre-line">${esc(aerobico.orientacoes)}</p></div>` : ''}
      ${aerobico.treinos.map((x, i) => { const u = sessoes.find((s) => s.treino_id === x.id); return `<a class="card aer-c" href="#/aerobico/${x.id}"><small>Treino ${i + 1}</small><b>${esc(x.nome)}</b>${x.grupo ? `<em>${esc(x.grupo)}</em>` : ''}${x.orientacoes ? `<p>${esc(x.orientacoes)}</p>` : ''}<span class="link">${u ? 'Feito em ' + dataBR(u.data) + ' · ' : ''}Abrir ›</span></a>`; }).join('')}`;
    return;
  }
  main.innerHTML = `<a class="link" href="#/aerobico">‹ Aeróbico</a><h1>${esc(t.nome)}</h1>${t.grupo ? `<p>${esc(t.grupo)}</p>` : ''}
    ${aerobico.orientacoes ? `<div class="card"><h2>Instruções gerais</h2><p style="margin-top:6px;white-space:pre-line">${esc(aerobico.orientacoes)}</p></div>` : ''}
    <div class="card"><h2>O que fazer</h2><p style="margin-top:6px;white-space:pre-line;color:var(--txt);font-size:15.5px;line-height:1.55">${esc(t.orientacoes || 'Seu personal ainda não escreveu este treino.')}</p></div>
    <button class="btn ok larg" id="aer-ok">${sessoes.some((s) => s.data === hoje() && s.treino_id === t.id) ? 'Feito hoje ✓ · Registrar de novo' : 'Marcar como feito'}</button>`;
  $('#aer-ok').onclick = () => {
    let esforco = null;
    const m = modal(`<h2>Aeróbico feito 💪</h2><label>Quantos minutos você fez?<input id="aer-min" type="number" inputmode="numeric" min="1" max="300" placeholder="Ex.: 20"></label>
      <label>Quanto foi o esforço? (0 = muito leve · 10 = máximo)</label>
      <div class="chips">${[...Array(11)].map((_, i) => `<button class="chip" data-v="${i}">${i}</button>`).join('')}</div>
      <label>Quer contar algo ao seu personal? (opcional)<textarea id="aer-com" rows="2" placeholder="Ex.: fiz a opção B, na bike"></textarea></label>
      <button class="btn ok larg" id="aer-s">Salvar</button><button class="btn sec larg" data-n>Cancelar</button>`);
    $$('[data-v]', m).forEach((c) => c.onclick = () => { esforco = +c.dataset.v; $$('[data-v]', m).forEach((x) => x.classList.toggle('sel', x === c)); });
    $('[data-n]', m).onclick = () => m.remove();
    $('#aer-s', m).onclick = async () => {
      const min = parseInt($('#aer-min', m).value, 10);
      if (!(min > 0)) return toast('Informe quantos minutos você fez.');
      $('#aer-s', m).disabled = true; $('#aer-s', m).textContent = 'Salvando…';
      try {
        const ses = await q(sb.from('sessoes').insert({
          aluno_id: aluno.id, rotina_id: aerobico.id, treino_id: t.id, treino_nome: t.nome, treino_grupo: 'Aeróbico',
          iniciada_em: new Date(Date.now() - min * 60000).toISOString(), total_exercicios: 1, feitos: 1, volume_kg: 0,
          esforco, duracao_min: min, comentario: $('#aer-com', m).value.trim() || null,
        }).select('id,data,treino_id,treino_nome,treino_grupo,volume_kg,feitos,total_exercicios,conta,concluida_em,esforco,bonus_cargas,bonus_recordes,recordes,duracao_min').single());
        sessoes.unshift(ses); m.remove();
        const f = modal(`<div class="festa"><div class="e">🏃</div><h2>Aeróbico registrado!</h2><p style="margin-top:6px">${min} minutos${esforco != null ? ' · esforço ' + esforco + '/10' : ''}</p></div>
          <a class="btn ok larg" target="_blank" rel="noopener" href="${zapLink(`Olá! Aqui é ${aluno.nome}. Fiz o aeróbico hoje (${t.nome}): ${min} min${esforco != null ? ', esforço ' + esforco + '/10' : ''}.`)}">Avisar meu personal no WhatsApp</a>
          <button class="btn sec larg" data-n>Voltar ao início</button>`, 'centro');
        $('[data-n]', f).onclick = () => { f.remove(); location.hash = '#/inicio'; };
      } catch { $('#aer-s', m).disabled = false; $('#aer-s', m).textContent = 'Tentar de novo'; }
    };
  };
}

// ---------------- treinar ----------------
const RK = 's12-rascunho';
function lerRascunho() { try { const r = JSON.parse(localStorage.getItem(RK) || 'null'); return r && r.aluno_id === aluno?.id ? r : null; } catch { return null; } }
function gravaRascunho(r) {
  const status = $('#draft-status');
  try {
    localStorage.setItem(RK, JSON.stringify(r));
    if (status) status.textContent = 'Rascunho salvo neste aparelho';
  } catch {
    if (status) status.textContent = 'Sem espaço para salvar o rascunho. Mantenha esta tela aberta.';
  }
}
function limpaRascunho() { try { localStorage.removeItem(RK); } catch {} }
const temProgresso = (r) => Object.values(r.itens || {}).some((it) => it.series.some((s) => s.feita));

async function novoRascunho(t) {
  // cargas da última vez: primeiro o mesmo treino; se não tiver, a última vez que fez o exercício em qualquer treino (rotina nova, outro dia)
  const ult = sessoes.find((s) => s.treino_id === t.id);
  const idsEx = [...new Set(t.treino_exercicios.map((te) => te.exercicios?.id).filter(Boolean))];
  const recentes = sessoes.filter((s) => s.duracao_min == null).slice(0, 60).map((s) => s.id);
  const [prev, outros] = await Promise.all([
    ult ? q(sb.from('sessao_exercicios').select('treino_exercicio_id,series').eq('sessao_id', ult.id)) : [],
    idsEx.length && recentes.length ? q(sb.from('sessao_exercicios').select('sessao_id,exercicio_id,series').in('exercicio_id', idsEx).in('sessao_id', recentes)).catch(() => []) : [],
  ]);
  const porTe = Object.fromEntries(prev.map((p) => [p.treino_exercicio_id, p.series || []]));
  const ordem = Object.fromEntries(recentes.map((id, i) => [id, i])), porEx = {};
  outros.filter((o) => (o.series || []).some((x) => x.feita && x.carga != null)).sort((a, b) => ordem[a.sessao_id] - ordem[b.sessao_id])
    .forEach((o) => { if (!porEx[o.exercicio_id]) porEx[o.exercicio_id] = o.series; });
  const itens = {};
  t.treino_exercicios.forEach((te) => {
    const ls = linhasDe(te), n = ls.length, reps = ls.map((x) => { const m = String(x.reps || '').match(/^\s*(\d+)/); return m ? +m[1] : null; });
    let p = porTe[te.id] || [];
    if (!p.some((x) => x.carga != null)) p = porEx[te.exercicios?.id] || [];
    const ultimaP = p[p.length - 1];
    itens[te.id] = {
      ant: p.length ? p.filter((s) => s.feita).map((s) => `${s.carga ?? 0}kg×${s.reps ?? '-'}`).join(' · ') : '',
      antS: p.map((x) => ({ carga: x.carga ?? null, feita: !!x.feita })),
      series: [...Array(n)].map((_, i) => { const c = p[i]?.carga ?? ultimaP?.carga; return { carga: c ?? num(ls[i]?.carga), pre: c != null, reps: reps[i] ?? null, feita: false }; }),
    };
  });
  return { v: 2, aluno_id: aluno.id, treino_id: t.id, iniciada_em: new Date().toISOString(), itens };
}
async function telaTreinar(id) {
  const t = treinos.find((x) => x.id === id);
  if (!t) { location.hash = '#/inicio'; return; }
  let r = lerRascunho();
  if (r && r.v !== 2) { limpaRascunho(); r = null; } // rascunho do formato antigo
  if (r && r.treino_id !== t.id && temProgresso(r)) {
    const outro = treinos.find((x) => x.id === r.treino_id);
    const ok = await new Promise((res) => {
      const m = modal(`<h2>Treino em andamento</h2><p style="margin-top:6px">Você começou o ${esc(outro?.nome || 'outro treino')} e não finalizou. Quer descartar e começar o ${esc(t.nome)}?</p>
        <button class="btn pri larg" data-s>Descartar e começar</button><button class="btn sec larg" data-n>Voltar para o ${esc(outro?.nome || 'treino')}</button>`);
      $('[data-s]', m).onclick = () => { m.remove(); res(true); }; $('[data-n]', m).onclick = () => { m.remove(); res(false); };
    });
    if (!ok) { location.hash = '#/treinar/' + r.treino_id; return; }
    r = null;
  }
  if (!r || r.treino_id !== t.id) { main.innerHTML = '<p style="margin-top:30vh;text-align:center">Preparando seu treino…</p>'; r = await novoRascunho(t); if (main.dataset.view !== 'treinar' || location.hash.split('/').at(-1) !== id) return; }
  const itens = t.treino_exercicios;
  itens.forEach((te) => { if (!r.itens[te.id]) r.itens[te.id] = { ant: '', series: [{ carga: num(te.carga), reps: null, feita: false }] }; });
  const feito = (te) => r.itens[te.id].series.length > 0 && r.itens[te.id].series.every((s) => s.feita);

  const lh = (te) => r.itens[te.id].linhasHoje || linhasDe(te);
  const linhaI = (te, i) => { const l = lh(te); return l[i] ?? l[l.length - 1] ?? {}; };
  const serieHtml = (te, s, i) => `<div class="serie ${s.feita ? 'on' : ''}" data-s="${i}"><span>${i + 1}ª</span>
    <div class="meta-r">${esc(repsTxt(linhaI(te, i).reps) || '—')}</div>
    <input inputmode="decimal" data-k="carga" class="${s.pre && !s.feita ? 'pre' : ''}" value="${s.carga ?? ''}" placeholder="kg" aria-label="Carga da série ${i + 1}${s.pre ? ' (da última vez)' : ''}">
    <button class="int-r" data-int="${esc(linhaI(te, i).intervalo || '')}" aria-label="Intervalo da série ${i+1} ${esc(linhaI(te, i).intervalo || '')}">${icon('timer',15)} ${esc((linhaI(te, i).intervalo || '').replace(/\s+/g, '')) || 'Livre'}</button>
    <button class="check ${s.feita ? 'on' : ''}" data-cs aria-pressed="${!!s.feita}" aria-label="Série ${i + 1} feita">✓</button></div>`;
  const exHtml = (te) => {
    const it = r.itens[te.id], tr = it.troca, e = tr ? tr.ex : te.exercicios;
    if (it.pulado) return `<div class="ex pulado" data-te="${te.id}"><small class="exn">Exercício ${itens.indexOf(te) + 1}</small><b>${esc(te.exercicios.nome)}</b><small>Fora do treino de hoje (viagem)</small></div>`;
    return `<div class="ex ${feito(te) ? 'feito' : ''}" data-te="${te.id}">
      <div class="cab">${(tr ? e.video_url : te.video_url || e.video_url) ? thumb(tr ? e.video_url : te.video_url || e.video_url) : ''}
        <div class="nm"><b>${esc(e.nome)}</b><small>${feito(te) ? 'Desmarcar todas as séries' : 'Marcar todas as séries'}</small></div>
        <button class="check ${feito(te) ? 'on' : ''}" data-ce aria-pressed="${feito(te)}" aria-label="Todas as séries deste exercício">✓</button></div>
      ${e.instrucoes ? `<details style="margin-top:8px"><summary class="link" style="padding:0">Como fazer</summary><p style="font-size:13.5px;margin-top:4px;white-space:pre-line">${esc(e.instrucoes)}</p></details>` : ''}
      <div class="serie-tit" style="margin-top:10px"><span>Série</span><span>Reps</span><span>Kg</span><span>Pausa</span><span>Feita</span></div>
      <div class="series">${it.series.map((s, i) => serieHtml(te, s, i)).join('')}</div>
      ${te.metodo ? `<div class="metodo"><b>Método</b><p>${esc(te.metodo)}</p></div>` : ''}
      ${te.observacao ? `<p class="obs">${esc(te.observacao)}</p>` : ''}
      ${it.ant ? `<p class="ant">Última vez: ${esc(it.antS ? antTxt(lh(te), it.antS) || it.ant : it.ant)}${it.series.some((x) => x.pre && !x.feita) ? ' · <span class="pre-dica">Toque na carga sugerida para editar.</span>' : ''}</p>` : ''}
      <div class="exercise-tools">
      ${tr ? `<p class="trocado">⇄ Trocado hoje · era ${esc(te.exercicios.nome)}${r.viagem ? '' : ' <button class="link" data-destroca>desfazer</button>'}</p>` : r.viagem ? '' : `<button class="btn-troca" data-troca>${icon('swap',16)} Trocar exercício</button>`}

      ${temAnalise(e.nome) ? `<button class="btn-analise" data-analise>${icon('video',16)} Analisar minha série${ATIVOS.includes(tipoCorrecao(e.nome).tipo) ? '' : ' (teste)'}</button>${it.analise ? `<p class="an-feita">✓ Série analisada: ${it.analise.boas} de ${it.analise.total} repetições boas</p>` : ''}` : ''}
      </div></div>`;
  };
  const blocks = grupos(itens);
  const available = (te) => !r.itens[te.id].pulado;
  const pending = (te) => available(te) && !feito(te);
  const first = blocks.findIndex((group) => group.some(pending));
  const selected = blocks.findIndex((group) => group.some((te) => te.id === r.current && pending(te)));
  const active = selected >= 0 ? selected : Math.max(first, 0);
  const blockTitle = (group) => group.map((te) => (r.itens[te.id].troca?.ex || te.exercicios).nome).join(' + ');
  const blockHtml = (group, i) => `<details class="workout-block" data-block="${i}" ${active === i ? 'open' : ''}>
    <summary><span class="order">${i+1}</span><span class="block-name">
    <b>${esc(blockTitle(group))}</b><small></small></span>${icon('down',18)}</summary>
    <div class="${group.length > 1 ? 'combo' : 'single'}">
      ${group.length > 1 ? `<small>${nomeCombo(group.length)}</small>` : ''}${group.map(exHtml).join('')}
    </div>
    <button class="advance" data-advance>Próximo exercício ${icon('arrow',18)}</button>
  </details>`;
  main.innerHTML = `<div class="split-line workout-top"><a class="icon-link" href="#/inicio">${icon('back',18)} Início</a>
    <span id="draft-status" role="status"></span></div>
    <div class="split-line"><div><h1>${esc(t.nome)}</h1><p>${esc(t.grupo || '')}</p></div>
    <button class="btn-troca" data-duvida>${icon('chat',17)} Dúvidas</button></div>
    ${r.viagem ? `<div class="viagem-on"><b>✈️ Treino adaptado para hoje</b><p>${esc(r.viagem.local)}${r.viagem.tempo ? ' · ' + esc(r.viagem.tempo) : ''}</p>${r.viagem.mensagem ? `<p>${esc(r.viagem.mensagem)}</p>` : ''}<button class="link" id="vg-des">Voltar ao treino original</button></div>`
      : `<button class="travel-option" id="vg">${icon('swap',16)} Adaptar treino para viagem</button>`}
    ${t.orientacoes ? `<div class="card" style="padding:12px"><p style="white-space:pre-line">${esc(t.orientacoes)}</p></div>` : ''}
    <div id="exs">${blocks.map(blockHtml).join('')}</div>
    <div class="rodape-fixo"><div class="in">
      <div class="split-line"><div class="workout-progress"><b id="done-label" aria-live="polite"></b>
      <div class="barra-prog"><i id="prog"></i></div></div><button class="btn ok" id="fim">Finalizar treino</button></div>
    </div></div>`;
  const ativos = () => itens.filter(available);
  const panels = $$('[data-block]');
  const nextBlock = (i) => {
    for (let step = 1; step < blocks.length; step++) {
      const next = (i + step) % blocks.length;
      if (blocks[next].some(pending)) return next;
    }
    return -1;
  };
  const atualiza = () => {
    const at = ativos(), f = at.filter(feito).length;
    const all = at.flatMap((te) => r.itens[te.id].series);
    $('#prog').style.width = (all.length ? all.filter((s) => s.feita).length / all.length * 100 : 0) + '%';
    $('#done-label').textContent = `${f} de ${at.length} exercícios`;
    panels.forEach((panel, i) => {
      const group = blocks[i], series = group.filter(available).flatMap((te) => r.itens[te.id].series);
      const done = series.filter((s) => s.feita).length;
      const complete = done > 0 && done === series.length;
      panel.classList.toggle('complete', complete);
      $('.order', panel).textContent = complete ? '✓' : i+1;
      $('.block-name b', panel).textContent = blockTitle(group);
      $('.block-name small', panel).textContent = series.length ? `${done} de ${series.length} séries` : 'Fora do treino de hoje';
      $('[data-advance]', panel).hidden = nextBlock(i) < 0;
    });
  };
  function showBlock(index) {
    panels.forEach((panel, i) => { panel.open = i === index; });
    r.current = blocks[index].find(pending)?.id || blocks[index][0].id;
    gravaRascunho(r);
    const summary = $('summary', panels[index]);
    summary.focus({ preventScroll: true });
    panels[index].scrollIntoView({ block: 'start' });
  }
  panels.forEach((panel, i) => {
    $('summary', panel).onclick = (event) => {
      if (panel.open) return;
      event.preventDefault();
      showBlock(i);
    };
    $('[data-advance]', panel).onclick = () => { const next = nextBlock(i); if (next >= 0) showBlock(next); };
  });
  const redesenhaEx = (te) => {
    if (!panels[0]?.isConnected) return;
    const el = $(`[data-te="${te.id}"]`);
    if (!el) return;
    const expanded = $('details', el)?.open;
    el.outerHTML = exHtml(te);
    const details = $(`[data-te="${te.id}"] details`);
    if (expanded && details) details.open = true;
    atualiza();
  };
  atualiza();
  gravaRascunho(r);
  if (active > 0) panels[active].scrollIntoView({ block: 'start' });
  $('#exs').addEventListener('input', (e) => {
    const inp = e.target.closest('[data-k]'); if (!inp) return;
    const te = itens.find((x) => x.id === inp.closest('[data-te]').dataset.te), i = +inp.closest('[data-s]').dataset.s;
    r.itens[te.id].series[i][inp.dataset.k] = num(inp.value); r.itens[te.id].series[i].pre = false; inp.classList.remove('pre'); gravaRascunho(r);
  });
  $('#exs').addEventListener('focusin', (e) => { if (e.target.matches('input.pre')) setTimeout(() => e.target.select(), 0); }); // toque já seleciona a carga antiga para trocar
  $('#exs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const card = b.closest('[data-te]'); if (!card) return;
    const te = itens.find((x) => x.id === card.dataset.te), it = r.itens[te.id];
    if (b.hasAttribute('data-cs')) {
      const s = it.series[+b.closest('[data-s]').dataset.s]; s.feita = !s.feita;
      if (s.feita && navigator.vibrate) navigator.vibrate(30);
    } else if (b.hasAttribute('data-ce')) {
      const v = !feito(te); it.series.forEach((s) => { s.feita = v; }); if (v && navigator.vibrate) navigator.vibrate(40);
    } else if (b.hasAttribute('data-int')) { abreIntervalo(b.dataset.int); return;
    } else if (b.hasAttribute('data-troca')) { trocaExercicio(te, (ex, motivo) => { it.troca = { ex, motivo }; gravaRascunho(r); redesenhaEx(te); }); return;
    } else if (b.hasAttribute('data-analise')) {
      const ex = it.troca ? it.troca.ex : te.exercicios;
      abreAnalise(ex, it, (res) => {
        it.analise = { total: res.total, boas: res.boas };
        const s = it.series.find((x) => !x.feita);
        if (res.registrar && s) { s.reps = res.total; s.feita = true; }
        gravaRascunho(r); redesenhaEx(te);
      });
      return;
    } else if (b.hasAttribute('data-destroca')) { delete it.troca;
    } else if (b.hasAttribute('data-add')) {
      const u = it.series[it.series.length - 1]; it.series.push({ carga: u?.carga ?? null, reps: u?.reps ?? null, feita: false });
    } else return;
    const focusTarget = b.hasAttribute('data-cs') ? `[data-s="${b.closest('[data-s]').dataset.s}"] [data-cs]` : '[data-ce]';
    r.current = te.id;
    gravaRascunho(r); redesenhaEx(te);
    $(`[data-te="${te.id}"] ${focusTarget}`)?.focus({ preventScroll: true });
  });
  $('#fim').onclick = () => finaliza(t, r, ativos(), feito);
  if ($('#vg')) $('#vg').onclick = () => adaptaViagem(t, (res, local, tempo) => {
    r.viagem = { local, tempo, mensagem: res.mensagem || '' };
    res.exercicios.forEach((x) => {
      const it = r.itens[x.te_id]; if (!it) return;
      if (x.acao === 'tirar') { it.pulado = true; it.series = []; return; }
      if (x.acao === 'trocar' && x.ex) it.troca = { ex: x.ex, motivo: 'Viagem: ' + local };
      if (x.linhas?.length) {
        it.linhasHoje = x.linhas;
        it.series = x.linhas.map((l) => { const m = String(l.reps || '').match(/^\s*(\d+)/); return { carga: x.acao === 'manter' ? it.series[0]?.carga ?? null : null, reps: m ? +m[1] : null, feita: false }; });
      }
    });
    gravaRascunho(r); telaTreinar(t.id);
  });
  if ($('#vg-des')) $('#vg-des').onclick = async () => { if (temProgresso(r) && !confirm('Voltar ao treino original? As séries marcadas serão apagadas.')) return; limpaRascunho(); telaTreinar(t.id); };
}

// descanso entre séries
let descT = null;
function paraDescanso() { clearInterval(descT); descT = null; $('.descanso')?.remove(); }
function iniciaDescanso(seg) {
  paraDescanso(); if (!seg) return;
  const fim = Date.now() + seg * 1000;
  const d = document.createElement('div'); d.className = 'descanso';
  d.innerHTML = '<span>Descanso</span><b></b><button>Pular</button>';
  document.body.append(d); $('button', d).onclick = paraDescanso;
  const tique = () => {
    const s = Math.max(0, Math.round((fim - Date.now()) / 1000));
    $('b', d).textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (s <= 0) { paraDescanso(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); toast('Descanso acabou. Próxima série!'); }
  };
  tique(); descT = setInterval(tique, 500);
}

// ---------------- assistente: trocar exercício (com foto opcional) ----------------
function reduzFoto(arq) { // até 1024 px, JPEG: leve para enviar
  return new Promise((ok, erro) => {
    const img = new Image(), url = URL.createObjectURL(arq);
    img.onload = () => {
      const k = Math.min(1, 1024 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = erro; img.src = url;
  });
}
function trocaExercicio(te, aoEscolher) {
  let motivo = 'Aparelho ocupado', foto = null;
  const MOTIVOS = ['Aparelho ocupado', 'Não tem na academia', 'Estou viajando', 'Outro'];
  const alts = te.alternativos || [];
  const m = modal(`<h2>Trocar exercício</h2><p style="margin-top:4px">Só por hoje, no lugar de <b style="color:var(--txt)">${esc(te.exercicios.nome)}</b>. Seu treino continua igual.</p>
    ${alts.length ? `<h3 style="margin-top:14px">Opções do seu personal</h3>${alts.map((x, i) => `<div class="sug">${thumb(x.video_url)}<div class="nm"><b>${esc(x.nome)}</b><small>Alternativa indicada pelo seu personal</small></div><button class="btn pri" data-alt="${i}">Usar</button></div>`).join('')}<h3 style="margin-top:16px">Ou peça outras sugestões</h3>` : ''}
    <label>Por que quer trocar?</label><div class="chips">${MOTIVOS.map((x, i) => `<button class="chip ${i ? '' : 'sel'}" data-mo="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <label class="foto-btn">📷 Foto do aparelho que você tem (opcional)<input type="file" accept="image/*" capture="environment" id="ft" hidden></label>
    <img id="fp" class="foto-prev" hidden alt="">
    <button class="btn pri larg" id="ve">Ver sugestões</button>
    <div id="sg"></div>
    <p class="dor">Sentiu dor? Pare o exercício e <a class="link" href="${zapLink('Olá! Senti dor no exercício ' + te.exercicios.nome + ' hoje.')}" target="_blank" rel="noopener">fale com seu personal</a>.</p>
    <button class="btn sec larg" data-n>Cancelar</button>`);
  $('[data-n]', m).onclick = () => m.remove();
  $$('[data-alt]', m).forEach((u) => u.onclick = () => { const x = alts[+u.dataset.alt]; m.remove(); aoEscolher({ id: x.id, nome: x.nome, video_url: x.video_url || null, instrucoes: x.instrucoes || null }, 'Alternativo do personal'); toast('Trocado por ' + x.nome + ' só hoje.'); });
  $$('[data-mo]', m).forEach((c) => c.onclick = () => { motivo = c.dataset.mo; $$('[data-mo]', m).forEach((x) => x.classList.toggle('sel', x === c)); });
  $('#ft', m).onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { foto = await reduzFoto(f); $('#fp', m).src = foto; $('#fp', m).hidden = false; } catch { toast('Não consegui abrir a foto.'); }
  };
  $('#ve', m).onclick = async () => {
    const b = $('#ve', m); b.disabled = true; b.textContent = foto ? 'Analisando a foto…' : 'Buscando opções…';
    const { data, error } = await sb.functions.invoke('assistente', { body: { te_id: te.id, motivo, foto } });
    b.disabled = false; b.textContent = 'Ver sugestões de novo';
    let erro = data?.erro || null;
    if (error) { try { erro = (await error.context.json()).erro; } catch { erro = 'Sem conexão. Tente de novo.'; } }
    if (erro) { $('#sg', m).innerHTML = `<p class="erro">${esc(erro)}</p>`; return; }
    const sg = data.sugestoes || [];
    $('#sg', m).innerHTML = `${data.aparelho ? `<p class="ia-ap">📷 ${esc(data.aparelho)}</p>` : ''}${data.mensagem ? `<p style="margin-top:8px">${esc(data.mensagem)}</p>` : ''}
      ${sg.map((x, i) => `<div class="sug">${thumb(x.video_url)}<div class="nm"><b>${esc(x.nome)}</b><small>${esc(x.por_que || '')}</small></div><button class="btn pri" data-us="${i}">Usar</button></div>`).join('') || '<p style="margin-top:8px">Nenhuma opção encontrada. Fale com seu personal.</p>'}`;
    $$('[data-us]', m).forEach((u) => u.onclick = () => {
      const x = sg[+u.dataset.us]; m.remove();
      aoEscolher({ id: x.id, nome: x.nome, video_url: x.video_url || null, instrucoes: x.instrucoes || null }, motivo);
      toast('Trocado por ' + x.nome + ' só hoje.');
    });
  };
}

// ---------------- correção por vídeo (análise no próprio celular) ----------------
function abreAnalise(ex, it, aoTerminar) {
  const tc = tipoCorrecao(ex.nome), agach = tc.tipo === 'agachamento', variante = tc.variante;
  const proxima = it.series.findIndex((x) => !x.feita);
  let replay = null, urlVid = null, video = null, resultado = null;
  const m = modal(`<div id="an"></div>`);
  const fecha = () => { replay?.para(); if (urlVid) URL.revokeObjectURL(urlVid); m.remove(); if (resultado) aoTerminar({ ...resultado, registrar: false }); };
  m.addEventListener('mousedown', (e) => { if (e.target === m) { replay?.para(); if (urlVid) URL.revokeObjectURL(urlVid); } });
  const caixa = $('#an', m);

  function inicio(erro = '') {
    const passos = agach ? ['Apoie o celular parado, <b>de lado</b> para você, na altura do quadril, a uns 2 a 3 metros.', 'O corpo inteiro precisa aparecer: <b>dos pés à cabeça</b>.'] : COMO_FILMAR[tc.tipo];
    caixa.innerHTML = `<h2>📹 Analisar minha série</h2><p style="margin-top:2px">${esc(ex.nome)} · ${esc(agach ? 'agachamento ' + NOME_VARIANTE[variante] : NOME_TIPO[tc.tipo])}</p>
      <ol class="an-passos">${passos.map((x) => `<li>${x}</li>`).join('')}<li>Grave a série toda, do jeito que você treina. Até 90 segundos.</li></ol>
      ${erro ? `<p class="erro">${esc(erro)}</p>` : ''}
      <label class="foto-btn">🎥 Gravar agora<input type="file" accept="video/*" capture="environment" data-vid hidden></label>
      <label class="foto-btn" style="margin-top:8px">📁 Escolher vídeo da galeria<input type="file" accept="video/*" data-vid hidden></label>
      <p style="font-size:12.5px;margin-top:10px">O vídeo é analisado no seu celular e não é enviado. Seu personal recebe só o resultado e uma foto.</p>
      <button class="btn sec larg" data-n>Fechar</button>`;
    $('[data-n]', caixa).onclick = fecha;
    $$('[data-vid]', caixa).forEach((inp) => inp.onchange = () => { const f = inp.files?.[0]; if (f) analisa(f); });
  }

  async function analisa(arq) {
    caixa.innerHTML = `<h2>Analisando sua série…</h2><p id="an-st" style="margin-top:6px">Preparando a análise (na primeira vez demora um pouco mais)…</p><div class="an-barra"><i id="an-b"></i></div>
      <p style="font-size:12.5px;margin-top:10px">Deixe esta tela aberta.</p>`;
    try {
      const A = await import('../analise.js?v=202612122130');
      if (urlVid) URL.revokeObjectURL(urlVid);
      urlVid = URL.createObjectURL(arq);
      // o vídeo fica na página (o iPhone não lê vídeo fora dela)
      video = document.createElement('video'); video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.preload = 'auto';
      video.style.cssText = 'display:block;width:100%;max-height:40vh;object-fit:contain;border-radius:14px;margin-top:12px;background:#000';
      caixa.append(video); video.src = urlVid; video.load();
      await new Promise((ok, erro) => { video.onloadedmetadata = ok; video.onerror = () => erro(new Error('Não consegui abrir esse vídeo.')); setTimeout(() => erro(new Error('O vídeo demorou demais para abrir. Tente de novo.')), 20000); });
      if (video.duration > 95) throw new Error('O vídeo tem mais de 90 segundos. Grave só a série.');
      if (video.readyState < 2) { try { await video.play(); } catch {} for (let i = 0; i < 100 && video.readyState < 2; i++) await new Promise((ok) => setTimeout(ok, 100)); video.pause(); }
      await A.carregaDetector();
      $('#an-st', caixa).textContent = 'Lendo os movimentos…';
      const dados = await A.processaVideo(video, (p) => { const b = $('#an-b', caixa); if (b) b.style.width = Math.round(p * 100) + '%'; });
      const r = agach ? avaliaAgachamentoTreino(dados, variante) : analisaSerie(dados, tc.tipo);
      if (r.erro) return inicio(r.erro);
      resultado = { total: r.total, boas: r.boas };
      mostra(r, dados);
    } catch (e) { inicio(e.message || 'Não consegui analisar. Tente de novo.'); }
  }

  async function mostra(r, dados) {
    const criaReplay = agach ? (await import('./replay-agacha.js?v=202612122130')).criaReplayAgacha : (await import('./replay-serie.js?v=202612171500')).criaReplaySerie;
    caixa.innerHTML = `<h2>Resultado da série</h2>
      <div class="an-nota ${r.nota}"><b>${NOTA_TXT[r.nota]}</b><span>${r.boas} de ${r.total} repetições boas${agach ? ` · quadril em média ${r.medias.quadril}°` : ''}</span></div>
      ${r.deFrente ? '<p class="an-aviso">Parece que o vídeo foi gravado de frente. Os ângulos ficam mais certos de lado; na próxima, vire de lado para a câmera.</p>' : ''}
      <canvas class="an-canvas" id="an-c"></canvas>
      <div class="an-reps"><button id="an-pp" aria-label="Pausar">⏸</button>${r.repeticoes.map((x, i) => `<button data-rep="${i}" class="${x.boa ? 'boa' : 'ruim'}">${x.n}</button>`).join('')}</div>
      <h3>O que melhorar</h3>${r.dicas.map((d) => `<div class="dica ${d.tipo}"><b>${esc(d.titulo)}</b><p>${esc(d.texto)}</p></div>`).join('')}
      ${proxima >= 0 ? `<button class="btn ok larg" data-reg>✓ Registrar ${r.total} reps na ${proxima + 1}ª série</button>` : ''}
      <button class="btn sec larg" data-outra>Analisar outra série</button><button class="btn sec larg" data-n>Fechar</button>
      <p id="an-env" style="font-size:12.5px;margin-top:8px;text-align:center">Enviando o resultado para o seu personal…</p>`;
    video.style.cssText = 'position:absolute;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none';
    caixa.append(video);
    replay = criaReplay({ canvas: $('#an-c', caixa), video, r, W: dados.W, H: dados.H });
    replay.inicia();
    $('#an-pp', caixa).onclick = (e) => { e.target.textContent = replay.alterna() ? '▶' : '⏸'; };
    $$('[data-rep]', caixa).forEach((b) => b.onclick = () => { replay.vaiPara(r.repeticoes[+b.dataset.rep]); $('#an-pp', caixa).textContent = '⏸'; });
    $('[data-n]', caixa).onclick = fecha;
    $('[data-outra]', caixa).onclick = () => { replay?.para(); replay = null; if (resultado) aoTerminar({ ...resultado, registrar: false }); resultado = null; inicio(); };
    if ($('[data-reg]', caixa)) $('[data-reg]', caixa).onclick = () => { replay?.para(); if (urlVid) URL.revokeObjectURL(urlVid); m.remove(); aoTerminar({ ...resultado, registrar: true }); resultado = null; toast(`${r.total} reps registradas.`); };
    salvaAnalise(r, ex).then((ok) => { const p = $('#an-env', caixa); if (p) p.textContent = ok ? '✓ Resultado enviado para o seu personal.' : 'Não consegui enviar agora; o resultado ficou só aqui.'; });
  }

  async function salvaAnalise(r, ex) {
    try {
      const ruins = (x) => Object.values(x.crit).filter((v) => v === 'vermelho').length * 2 + Object.values(x.crit).filter((v) => v === 'amarelo').length;
      const pior = [...r.repeticoes].sort((a, b) => (a.boa - b.boa) || (ruins(b) - ruins(a)) || (agach ? a.medidas.quadril - b.medidas.quadril : 0))[0];
      let foto = null;
      try {
        const blob = await replay.foto(pior);
        const caminho = `${aluno.id}/${crypto.randomUUID()}.jpg`;
        const { error } = await sb.storage.from('analises').upload(caminho, blob, { contentType: 'image/jpeg' });
        if (!error) foto = caminho;
      } catch { /* sem foto, segue */ }
      const { error } = await sb.from('analises_video').insert({
        aluno_id: aluno.id, exercicio_id: /^[0-9a-f-]{36}$/i.test(ex.id || '') ? ex.id : null, exercicio_nome: ex.nome, variante: agach ? r.variante : tc.tipo,
        reps: r.total, reps_boas: r.boas, nota: r.nota, resumo: { ...(agach ? resumoParaSalvar(r) : resumoSerie(r)), rep_foto: pior.n }, foto,
      });
      return !error;
    } catch { return false; }
  }
  inicio();
}

// ---------------- assistente: dúvidas (chat) ----------------
const chaveChat = () => 's12-chat-' + aluno.id;
function lerChat() { try { const c = JSON.parse(localStorage.getItem(chaveChat()) || '[]'); return Array.isArray(c) ? c : []; } catch { return []; } }
function gravaChat(c) { try { localStorage.setItem(chaveChat(), JSON.stringify(c.slice(-30))); } catch { /* sem armazenamento: segue só na tela */ } }
document.addEventListener('click', (e) => { if (e.target.closest('[data-duvida]')) { e.preventDefault(); abreDuvidas(); } });
function abreDuvidas() {
  let conversa = lerChat();
  const m = modal(`<div class="chat-cab"><h2>Dúvidas do treino</h2><button class="link" id="cx">Fechar</button></div>
    <div class="chat-lista" id="cl"></div>
    <div class="chat-env"><textarea id="ct" rows="1" placeholder="Escreva sua dúvida…"></textarea><button class="btn pri" id="ce" aria-label="Enviar">➤</button></div>
    <p class="chat-rod">Respostas do assistente com base no seu treino. Dor ou algo sério? <a class="link" href="${zapLink('Olá! Aqui é ' + aluno.nome + '. Tenho uma dúvida sobre o treino: ')}" target="_blank" rel="noopener">Fale com seu personal</a>. <button class="link" id="cz">Limpar conversa</button></p>`, 'chat');
  const lista = $('#cl', m);
  const bolha = (x) => `<div class="msg ${x.de}">${esc(x.txt).replace(/\n/g, '<br>')}${x.dor ? `<a class="btn ok" style="margin-top:8px" href="${zapLink('Olá! Aqui é ' + aluno.nome + '. ' + (x.pergunta || 'Senti dor no treino.'))}" target="_blank" rel="noopener">Falar com meu personal no WhatsApp</a>` : ''}</div>`;
  const desenha = () => {
    lista.innerHTML = conversa.length ? conversa.map(bolha).join('') : `<div class="msg ia">Oi, ${esc(primeiro(aluno.nome))}! Sou o assistente do seu treino. Pode perguntar sobre carga, execução, descanso ou como usar o app.</div>`;
    lista.scrollTop = lista.scrollHeight;
  };
  desenha();
  const fecha = () => m.remove();
  $('#cx', m).onclick = fecha;
  $('#cz', m).onclick = () => { conversa = []; gravaChat(conversa); desenha(); };
  const envia = async (txt) => {
    txt = String(txt || '').trim(); if (!txt) return;
    const b = $('#ce', m); if (b.disabled) return;
    const historico = conversa.slice(-8).map((x) => ({ de: x.de, txt: x.txt }));
    conversa.push({ de: 'aluno', txt }); $('#ct', m).value = ''; desenha();
    lista.insertAdjacentHTML('beforeend', '<div class="msg ia pensando">Pensando…</div>'); lista.scrollTop = lista.scrollHeight;
    b.disabled = true;
    const { data, error } = await sb.functions.invoke('assistente', { body: { acao: 'duvida', pergunta: txt, historico } });
    b.disabled = false;
    let erro = data?.erro || null;
    if (error) { try { erro = (await error.context.json()).erro; } catch { erro = 'Sem conexão. Tente de novo.'; } }
    if (erro) { conversa.pop(); desenha(); $('#ct', m).value = txt; toast(erro, 4000); return; }
    conversa.push({ de: 'ia', txt: data.resposta, dor: !!data.dor, pergunta: data.dor ? txt : undefined });
    gravaChat(conversa); desenha();
  };
  $('#ce', m).onclick = () => envia($('#ct', m).value);
  $('#ct', m).onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envia(e.target.value); } };
}

function adaptaViagem(t, aoUsar) {
  let local = 'Academia do hotel', tempo = '45 min', foto = null;
  const LOCAIS = ['Academia do hotel', 'Outra academia', 'Só halteres', 'Elástico', 'Peso do corpo'], TEMPOS = ['20 min', '30 min', '45 min', '60 min'];
  const m = modal(`<h2>✈️ Personal Travel</h2><p style="margin-top:4px">Seu personal com IA ajusta o ${esc(t.nome)} ao que você tem. Vale só para hoje.</p>
    <label>Onde você vai treinar?</label><div class="chips">${LOCAIS.map((x, i) => `<button class="chip ${i ? '' : 'sel'}" data-lo="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <label>Quanto tempo você tem?</label><div class="chips">${TEMPOS.map((x) => `<button class="chip ${x === tempo ? 'sel' : ''}" data-tp="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <label>Quer contar algo? (opcional)<input id="vn" placeholder="Ex.: tem halteres até 20 kg e um banco"></label>
    <label class="foto-btn">📷 Foto do espaço ou dos aparelhos (opcional)<input type="file" accept="image/*" capture="environment" id="vf" hidden></label>
    <img id="vp" class="foto-prev" hidden alt="">
    <button class="btn pri larg" id="va">Adaptar meu treino</button><div id="vr"></div>
    <button class="btn sec larg" data-n>Cancelar</button>`);
  $('[data-n]', m).onclick = () => m.remove();
  $$('[data-lo]', m).forEach((c) => c.onclick = () => { local = c.dataset.lo; $$('[data-lo]', m).forEach((x) => x.classList.toggle('sel', x === c)); });
  $$('[data-tp]', m).forEach((c) => c.onclick = () => { tempo = c.dataset.tp; $$('[data-tp]', m).forEach((x) => x.classList.toggle('sel', x === c)); });
  $('#vf', m).onchange = async (e) => { const f = e.target.files?.[0]; if (!f) return; try { foto = await reduzFoto(f); $('#vp', m).src = foto; $('#vp', m).hidden = false; } catch { toast('Não consegui abrir a foto.'); } };
  $('#va', m).onclick = async () => {
    const b = $('#va', m); b.disabled = true; b.textContent = 'Montando seu treino… (uns 10 segundos)';
    const { data, error } = await sb.functions.invoke('assistente', { body: { acao: 'viagem', treino_id: t.id, local, tempo, nota: $('#vn', m).value.trim(), foto } });
    b.disabled = false; b.textContent = 'Adaptar de novo';
    let erro = data?.erro || null;
    if (error) { try { erro = (await error.context.json()).erro; } catch { erro = 'Sem conexão. Tente de novo.'; } }
    if (erro) { $('#vr', m).innerHTML = `<p class="erro">${esc(erro)}</p>`; return; }
    const nomeDe = (id) => t.treino_exercicios.find((x) => x.id === id)?.exercicios.nome || '';
    $('#vr', m).innerHTML = `${data.mensagem ? `<p style="margin-top:10px">${esc(data.mensagem)}</p>` : ''}
      <div class="vg-lista">${data.exercicios.map((x) => `<div class="vg-it ${x.acao}"><b>${x.acao === 'trocar' ? esc(nomeDe(x.te_id)) + ' → ' + esc(x.ex.nome) : esc(nomeDe(x.te_id))}</b>
        <small>${x.acao === 'tirar' ? 'Fica fora hoje' : esc(x.linhas.map((l) => repsTxt(l.reps)).join(' / '))}${x.por_que ? ' · ' + esc(x.por_que) : ''}</small></div>`).join('')}</div>
      <button class="btn ok larg" id="vu">Usar este treino hoje</button>`;
    $('#vu', m).onclick = () => { m.remove(); aoUsar(data, local, tempo); toast('Treino adaptado. Bom treino!'); };
  };
}

function abreIntervalo(txt) {
  const t = String(txt || '').toLowerCase(), ns = (t.match(/\d+/g) || []).map(Number);
  let ops = /min|'/.test(t) ? [segundos(t)] : ns.length >= 2 ? ns.slice(0, 2) : ns.length ? ns : [45, 60, 90];
  ops = ops.filter((x) => x > 0);
  if (ops.length === 1) return cronometro(ops[0]);
  const m = modal(`<h2>Intervalo</h2><p style="margin-top:4px">Quanto tempo de descanso?</p><div class="int-ops">${ops.map((x) => `<button class="btn pri" data-sg="${x}">${x}s</button>`).join('')}</div><button class="btn sec larg" data-n>Cancelar</button>`);
  $$('[data-sg]', m).forEach((b) => b.onclick = () => { m.remove(); cronometro(+b.dataset.sg); });
  $('[data-n]', m).onclick = () => m.remove();
}
function bip() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(.25, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .6); o.start(); o.stop(a.currentTime + .6); } catch {} }
function cronometro(seg) {
  paraDescanso();
  let total = seg, fim = Date.now() + seg * 1000, id = null;
  const m = modal(`<div class="crono"><small>Intervalo</small><b></b><div class="cr-bar"><i></i></div>
    <div class="int-ops"><button class="btn sec" data-mais>+15s</button><button class="btn pri" data-fim>Voltar ao treino</button></div></div>`);
  const tq = () => {
    if (!m.isConnected) return clearInterval(id);
    const s = Math.max(0, Math.ceil((fim - Date.now()) / 1000));
    $('b', m).textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('.cr-bar i', m).style.width = (s / total) * 100 + '%';
    if (s <= 0) { clearInterval(id); m.remove(); bip(); if (navigator.vibrate) navigator.vibrate([200, 100, 200]); toast('Intervalo acabou. Bora para a próxima série!'); }
  };
  id = setInterval(tq, 250); tq();
  $('[data-mais]', m).onclick = () => { fim += 15000; total += 15; tq(); };
  $('[data-fim]', m).onclick = () => { clearInterval(id); m.remove(); };
}

function finaliza(t, r, itens, feito) {
  const feitos = itens.filter(feito).length;
  let vol = 0; const linhas = itens.map((te, i) => {
    const series = r.itens[te.id].series.map((s) => ({ carga: num(s.carga), reps: num(s.reps), feita: !!s.feita }));
    const v = series.filter((s) => s.feita).reduce((a, s) => a + (s.carga || 0) * (s.reps || 0), 0); vol += v;
    const tr = r.itens[te.id].troca;
    return { treino_exercicio_id: te.id, exercicio_id: tr ? tr.ex.id : te.exercicios.id, exercicio_nome: tr ? tr.ex.nome : te.exercicios.nome, ordem: i, feito: feito(te), series, volume_kg: v,
      troca: tr ? { de_id: te.exercicios.id, de_nome: te.exercicios.nome, motivo: tr.motivo || null } : null };
  });
  if (!feitos) { toast('Complete todas as séries de pelo menos um exercício para finalizar.'); return; }
  const conta = feitos * 2 >= itens.length;
  let esforco = null;
  const m = modal(`<h2>Finalizar treino</h2>
    <p style="margin-top:6px">${feitos} de ${itens.length} exercícios · <b style="color:var(--txt)">${fmtKg(vol)}</b> levantados</p>
    ${conta ? '' : '<p style="color:var(--alerta);margin-top:6px;font-size:13.5px">Para contar no ranking, marque pelo menos metade dos exercícios.</p>'}
    <label>Quanto foi o esforço? (0 = muito leve · 10 = máximo)</label>
    <div class="chips">${[...Array(11)].map((_, i) => `<button class="chip" data-v="${i}">${i}</button>`).join('')}</div>
    <label>Quer contar algo ao seu personal? (opcional)<textarea id="com" rows="2" placeholder="Ex.: senti o joelho no agachamento"></textarea></label>
    <button class="btn ok larg" id="salva">Salvar treino</button><button class="btn sec larg" data-n>Continuar treinando</button>`);
  $$('[data-v]', m).forEach((c) => c.onclick = () => { esforco = +c.dataset.v; $$('[data-v]', m).forEach((x) => x.classList.toggle('sel', x === c)); });
  $('[data-n]', m).onclick = () => m.remove();
  $('#salva', m).onclick = async () => {
    $('[data-n]', m).disabled = true;
    $('#salva', m).disabled = true; $('#salva', m).textContent = 'Salvando…';
    try {
      const ses = await q(sb.from('sessoes').insert({
        aluno_id: aluno.id, rotina_id: rotina.id, treino_id: t.id, treino_nome: t.nome, treino_grupo: t.grupo,
        iniciada_em: r.iniciada_em, total_exercicios: itens.length, feitos, volume_kg: Math.round(vol * 10) / 10,
        esforco, comentario: $('#com', m).value.trim() || null,
      }).select('id,data,treino_id,treino_nome,treino_grupo,volume_kg,feitos,total_exercicios,conta,concluida_em,esforco,bonus_cargas,bonus_recordes,recordes').single());
      await q(sb.from('sessao_exercicios').insert(linhas.map((l) => ({ ...l, sessao_id: ses.id }))));
      try { Object.assign(ses, await q(sb.rpc('registra_bonus', { p_sessao: ses.id }))); } catch { /* sem bônus, segue */ }
      sessoes.unshift(ses); limpaRascunho(); paraDescanso(); m.remove(); festa(ses, t);
    } catch { $('[data-n]', m).disabled = false; $('#salva', m).disabled = false; $('#salva', m).textContent = 'Tentar de novo'; }
  };
}
function festa(ses, t) {
  const sem = resumoSemana();
  const m = modal(`<div class="festa"><div class="e">🎉</div><h2>Treino concluído!</h2>
    <p style="margin-top:6px">Você levantou</p><div class="grande">${fmtKg(ses.volume_kg)}</div>
    ${(ses.recordes || []).length ? `<div class="recs"><b>🏆 ${ses.recordes.length === 1 ? 'Novo recorde pessoal!' : ses.recordes.length + ' recordes pessoais!'}</b>${ses.recordes.map((x) => `<span>${esc(x.nome)}: ${x.para > x.de ? `${(+x.de).toLocaleString('pt-BR')} → <b>${(+x.para).toLocaleString('pt-BR')} kg</b>` : `${(+x.para).toLocaleString('pt-BR')} kg × ${x.reps_ant} → <b>${x.reps} reps</b>`}</span>`).join('')}<small>+${ses.bonus_recordes} pontos</small></div>` : ''}
    ${ses.bonus_cargas ? '<p class="bonus">📝 +10 pontos por registrar todas as cargas</p>' : ses.conta ? '<p style="font-size:12.5px;margin-top:6px">Dica: preencha a carga de todas as séries (0 se for peso do corpo) e ganhe +10 pontos.</p>' : ''}
    <p style="margin-top:8px">Semana: <b style="color:var(--txt)">${sem.n} dia${sem.n === 1 ? '' : 's'}</b> · <b style="color:var(--txt)">${sem.pts} pontos</b></p>
    ${ses.conta ? '' : '<p style="color:var(--alerta);font-size:13px;margin-top:6px">Este treino não conta no ranking (menos da metade feita).</p>'}</div>
    <a class="btn ok larg" target="_blank" rel="noopener" href="${zapLink(`Olá! Aqui é ${aluno.nome}. Concluí o ${t.nome}${t.grupo ? ' (' + t.grupo + ')' : ''} hoje: ${ses.feitos}/${ses.total_exercicios} exercícios, ${fmtKg(ses.volume_kg)} de volume.${(ses.recordes || []).length ? ' Bati ' + ses.recordes.length + ' recorde' + (ses.recordes.length > 1 ? 's' : '') + ': ' + ses.recordes.map((x) => x.nome + ' ' + x.para + 'kg').join(', ') + ' 🏆' : ''}`)}">Avisar meu personal no WhatsApp</a>
    <button class="btn sec larg" data-n>Voltar ao início</button>`, 'centro');
  $('[data-n]', m).onclick = () => { m.remove(); location.hash = '#/inicio'; };
}

// ---------------- ranking ----------------
let abaRk = 'mes';
async function telaRanking() {
  main.innerHTML = `<h1>Ranking</h1><p>Entre os alunos do seu personal.</p>
    <div class="seg"><button data-a="mes">Mês</button><button data-a="ano">Ano</button><button data-a="semana">Semana</button><button data-a="recordes">Recordes</button><button data-a="volume">Volume</button></div>
    <div id="exp"></div><div class="card" id="rk" style="padding:6px 10px"><p class="vazio">Carregando…</p></div>
    <p class="regra-rk">🔄 A disputa é mês a mês: o ranking <b>zera no dia 1º de cada mês</b>, para quem acabou de entrar ter a mesma chance. Os pontos de cada mês ficam guardados e somam no <b>Ano</b>, que define o campeão geral em dezembro.</p>
    <p class="regra-rk">🥋 Todo mundo compete com todo mundo. A faixa ao lado do nome mostra o tempo de treino: ${chipFaixa('branca')} iniciante · ${chipFaixa('roxa')} intermediário · ${chipFaixa('preta')} avançado. A cada 6 meses de treino você sobe uma faixa.</p>
    ${aluno.ranking ? '' : '<p style="font-size:13px">Você está oculto para os outros alunos. Para aparecer, ative em Perfil.</p>'}`;
  $$('[data-a]').forEach((b) => b.onclick = () => { abaRk = b.dataset.a; carregaRk(); });
  carregaRk();
}
async function carregaRk() {
  $$('[data-a]').forEach((b) => b.classList.toggle('sel', b.dataset.a === abaRk));
  const sem = semanaDe(hoje()), h = hoje(), iniMes = h.slice(0, 8) + '01';
  const fimMes = new Date(+h.slice(0, 4), +h.slice(5, 7), 0).toLocaleDateString('sv-SE');
  const ano = +h.slice(0, 4), MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  if (abaRk === 'ano') {
    $('#exp').innerHTML = `<p style="font-size:13px;margin-top:10px">Campeonato ${ano}: soma dos pontos de todos os meses. 🏆 = meses que a pessoa venceu.</p>`;
    $('#rk').innerHTML = '<p class="vazio">Carregando…</p>';
    try {
      const dados = await q(sb.rpc('ranking_geral', { p_ano: ano }));
      const evo = (v) => v == null ? '–' : `<span class="${+v >= 0 ? 'sobe' : 'desce'}">${+v >= 0 ? '▲' : '▼'}${Math.abs(+v)}%</span>`;
      $('#rk').innerHTML = dados.length ? `<div class="tab-ano"><div class="cab"><span>#</span><span>Aluno</span><span>Pts</span><span>Dias</span><span>🏆</span><span>Evol.</span></div>${dados.map((d) => `<div class="${d.eu ? 'eu' : ''}${d.pos <= 3 ? ' top' : ''}"><span>${d.pos}º</span><span>${esc(d.nome)}${d.eu ? ' (você)' : ''} ${chipFaixa(d.faixa, true)}</span><span><b>${d.pontos}</b></span><span>${d.dias}</span><span>${d.titulos || '–'}</span><span>${evo(d.evolucao)}</span></div>`).join('')}</div>
        <p style="font-size:12px;margin-top:8px;color:var(--sub)">Evol. = quanto o volume (carga × repetições) do mês subiu ou caiu em relação ao mesmo período do mês passado. Cada um comparado com ele mesmo.</p>` : `<p class="vazio">Ninguém pontuou em ${ano} ainda.</p>`;
    } catch { $('#rk').innerHTML = '<p class="vazio">Não foi possível carregar o campeonato.</p>'; }
    return;
  }
  $('#exp').innerHTML = abaRk === 'volume'
    ? '<p style="font-size:13px;margin-top:10px">Maior volume em um único treino nesta semana (carga × repetições das séries feitas).</p>'
    : abaRk === 'recordes' ? '<p style="font-size:13px;margin-top:10px">Recordes pessoais no mês. Cada um compete com a própria marca: vale mais carga, ou mais repetições com a mesma carga, no mesmo exercício.</p>'
    : `<p style="font-size:13px;margin-top:10px">${abaRk === 'mes' ? `Disputa de ${MESES[+h.slice(5, 7) - 1]}: soma dos pontos de cada semana do mês. Cada semana vale assim:` : 'Pontos pelos dias treinados na semana (máximo 6, 1 dia é de descanso):'}</p>
       <div class="tabela">${[6, 5, 4, 3, 2, 1, 0].map((d) => `<div><b>${pontos(d)}</b>${d}d</div>`).join('')}</div>
       <div class="card como"><b>Pontos extras</b>
         <p>📝 <b>+10</b> no treino em que você preencher a carga de todas as séries (coloque 0 se for peso do corpo). Vale 1 vez por dia.</p>
         <p>🏆 <b>+5</b> por recorde pessoal: mais carga, ou mais repetições com a mesma carga, que a sua melhor marca naquele exercício. Até 3 por treino.</p>
         <p>📈 <b>+10</b> na semana em que seu volume total passar o da semana anterior.</p>
         <p style="color:var(--sub);font-size:12.5px">Você compete com você mesmo: evoluir com segurança vale mais que exagerar na carga.</p></div>`;
  $('#rk').innerHTML = '<p class="vazio">Carregando…</p>';
  try {
    const dados = abaRk === 'volume'
      ? await q(sb.rpc('ranking_volume', { p_inicio: sem[0], p_fim: sem[6] }))
      : abaRk === 'recordes' ? await q(sb.rpc('ranking_recordes', { p_inicio: iniMes, p_fim: fimMes }))
      : await q(sb.rpc('ranking_pontos', abaRk === 'mes' ? { p_inicio: iniMes, p_fim: fimMes } : { p_inicio: sem[0], p_fim: sem[6] }));
    $('#rk').innerHTML = dados.map((d) => `<div class="rk ${d.eu ? 'eu' : ''}"><div class="p ${d.pos <= 3 ? 'm' + d.pos : ''}">${d.pos <= 3 ? ['🥇', '🥈', '🥉'][d.pos - 1] : d.pos + 'º'}</div>
      <div class="nm"><b>${esc(d.nome)}${d.eu ? ' (você)' : ''} ${chipFaixa(d.faixa, true)}</b><small>${abaRk === 'recordes' ? 'Último: ' + esc(d.ultimo || '') : abaRk === 'volume' ? esc(d.treino || '') + ' · ' + dataBR(d.data) : d.dias + ' dia' + (d.dias === 1 ? '' : 's') + ' treinado' + (d.dias === 1 ? '' : 's')}</small></div>
      <div class="v">${abaRk === 'recordes' ? d.recordes + ' 🏆' : abaRk === 'volume' ? fmtKg(+d.volume_kg) : d.pontos + ' pts'}</div></div>`).join('') || `<p class="vazio">${abaRk === 'recordes' ? 'Nenhum recorde ainda este mês. Registre suas cargas e supere sua marca!' : 'Ninguém treinou ainda nesse período. Seja o primeiro!'}</p>`;
  } catch { $('#rk').innerHTML = '<p class="vazio">Não foi possível carregar o ranking.</p>'; }
}

// ---------------- perfil ----------------
function telaPerfil() {
  main.innerHTML = `<h1>Perfil</h1>
    <div class="card"><h2>${esc(aluno.nome)}</h2><p>${esc(aluno.email || '')}</p></div>
    <div class="card"><div class="sw"><div><b>Aparecer no ranking</b><p style="font-size:13px">Os outros alunos veem seu primeiro nome e seus pontos.</p></div><input type="checkbox" id="rk" ${aluno.ranking ? 'checked' : ''}></div></div>
    <button class="btn sec larg" id="inst">📲 Instalar o app no celular</button>
    <h3>Histórico</h3>
    ${sessoes.slice(0, 40).map((s) => `<div class="linha" style="cursor:default"><div class="nm"><b>${esc(s.treino_nome || 'Treino')}${s.treino_grupo ? ' · ' + esc(s.treino_grupo) : ''}</b><small>${dataBR(s.data)} · ${s.feitos}/${s.total_exercicios} exercícios${s.esforco != null ? ' · esforço ' + s.esforco : ''}</small></div><span class="tag ${s.conta ? 'ok' : ''}">${fmtKg(+s.volume_kg)}</span></div>`).join('') || '<p class="vazio">Seus treinos concluídos aparecem aqui.</p>'}
    <button class="btn sec larg" id="sair" style="margin-top:24px">Sair</button>`;
  $('#rk').onchange = async (e) => { await q(sb.rpc('define_ranking', { p_visivel: e.target.checked })); aluno.ranking = e.target.checked; toast(aluno.ranking ? 'Você aparece no ranking.' : 'Você ficou oculto no ranking.'); };
  $('#sair').onclick = sai;
  $('#inst').onclick = async () => {
    if (instalar) { instalar.prompt(); instalar = null; return; }
    const m = modal(`<h2>Instalar o app</h2>
      <p style="margin-top:8px"><b style="color:var(--txt)">iPhone (Safari):</b> toque em Compartilhar <span style="font-size:18px">⬆️</span> e depois em "Adicionar à Tela de Início".</p>
      <p style="margin-top:8px"><b style="color:var(--txt)">Android (Chrome):</b> toque no menu ⋮ e depois em "Instalar app" ou "Adicionar à tela inicial".</p>
      <button class="btn sec larg" data-n>Entendi</button>`);
    $('[data-n]', m).onclick = () => m.remove();
  };
}

// ---------------- início do app ----------------
sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') linkTipo = 'recovery'; });
(async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (linkHash) return telaSenha();
  if (linkCodigo) {
    const { data: r } = await sb.functions.invoke('acesso-aluno', { body: { codigo: linkCodigo, so_checa: true } });
    if (r?.ok) { linkTipo = r.tipo; linkEmail = r.email || ''; return telaSenha(); }
    linkCodigo = null;
    if (session) return carrega();
    return telaLogin('Este link expirou ou já foi usado. Peça um novo link ao seu personal.');
  }
  if (!session) return telaLogin(linkErro ? (/expired|invalid/i.test(linkErro) ? 'Este link expirou ou já foi usado. Peça um novo convite ao seu personal ou use "Esqueci minha senha".' : linkErro) : '');
  if (linkTipo === 'invite' || linkTipo === 'recovery') return telaSenha();
  carrega();
})();
