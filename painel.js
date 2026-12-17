// Painel do professor: login, alunos, link individual, resultados, comparação e reavaliação (60 dias)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { BLOCOS, riscoParq, idadeDe } from './anamnese.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// número seguro: tudo que vem do aluno passa por aqui antes de ir para a tela (evita injeção de código no painel)
const num = (x) => (x === null || x === undefined || x === '' || !Number.isFinite(+x) ? null : +x);
const notaOk = (n) => { n = num(n); return n != null && n >= 0 && n <= 3 ? Math.round(n) : null; };
const hoje = () => new Date().toLocaleDateString('sv-SE');
const dataBR = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—');
const dias = (d) => Math.round((new Date(d + 'T12:00') - new Date(hoje() + 'T12:00')) / 864e5);
const LINK = (t) => `${location.origin}/?a=${t}`;
const TESTES = [['agachamento', 'Agachamento profundo'], ['ombro', 'Mobilidade de ombro'], ['perna', 'Elevação da perna estendida'], ['tornozelo', 'Mobilidade de tornozelo'], ['wells', 'Sentar e alcançar']];
const TXT_NOTA = { 3: 'Excelente', 2: 'Bom, com limitações', 1: 'Precisa melhorar', 0: 'Dor' };

function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2600); }
function mostra(id) { ['#v-login', '#v-lista', '#v-aluno'].forEach((v) => $(v).classList.toggle('oculto', v !== id)); scrollTo({ top: 0 }); }

// ---------------- login ----------------
let criando = false;
$('#lg-troca').onclick = () => {
  criando = !criando;
  $('#lg-tit').textContent = criando ? 'Criar conta' : 'Entrar';
  $('#lg-ir').textContent = criando ? 'Criar conta' : 'Entrar';
  $('#lg-troca').textContent = criando ? 'Já tenho conta' : 'Criar minha conta';
  $('#lg-sub').textContent = criando ? 'Use seu e-mail e uma senha com 8 caracteres ou mais.' : 'Acesse seus alunos e avaliações.';
};
$('#lg-ir').onclick = async () => {
  const email = $('#lg-email').value.trim(), password = $('#lg-senha').value;
  $('#lg-erro').textContent = ''; $('#lg-erro').style.color = '';
  $('#lg-ir').disabled = true; $('#lg-ir').textContent = 'Aguarde…';
  const { data, error } = criando ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + '/painel.html' } }) : await sb.auth.signInWithPassword({ email, password });
  $('#lg-ir').disabled = false; $('#lg-ir').textContent = criando ? 'Criar conta' : 'Entrar';
  if (error) {
    const c = error.code || '';
    $('#lg-erro').textContent = c === 'invalid_credentials' || error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.'
      : c === 'email_not_confirmed' ? 'Falta confirmar seu e-mail. Abra o e-mail da Supabase (veja também o Lixo eletrônico) e clique no link de confirmação.'
      : c === 'over_email_send_rate_limit' || error.status === 429 ? 'Aguarde 1 minuto antes de tentar de novo. Se já criou a conta, confirme pelo e-mail e use "Já tenho conta".'
      : c === 'user_already_exists' ? 'Esse e-mail já tem conta. Toque em "Já tenho conta" e entre.'
      : c === 'weak_password' ? 'Senha fraca: use pelo menos 8 caracteres.'
      : error.message;
    return;
  }
  if (criando && !data.session) { $('#lg-erro').style.color = 'var(--ok)'; $('#lg-erro').textContent = 'Conta criada! Confirme pelo link que enviamos ao seu e-mail e depois entre aqui.'; }
};
$('#lg-senha').addEventListener('keydown', (e) => e.key === 'Enter' && $('#lg-ir').click());
$('#sair').onclick = () => sb.auth.signOut();
sb.auth.onAuthStateChange((_, s) => {
  $('#sair').classList.toggle('oculto', !s);
  if (s) { if ($('#v-login').classList.contains('oculto') === false || !alunos) carregaLista(); }
  else mostra('#v-login');
});
sb.auth.getSession().then(({ data }) => { if (!data.session) mostra('#v-login'); });

// ---------------- lista ----------------
let alunos = null;
const ultimaDe = (a) => (a.avaliacoes || []).slice().sort((x, y) => y.numero - x.numero)[0];
function situacao(a) {
  const u = ultimaDe(a);
  if (!a.ativo) return { chave: 'inativo', tags: [['Inativo', '']] };
  if (!u) return { chave: 'aguardando', tags: [['Ainda não começou', 'azul']] };
  if (u.status === 'em_andamento') return { chave: 'aguardando', tags: [[u.numero > 1 ? `Reavaliação ${u.numero} em andamento` : 'Avaliação em andamento', 'azul']] };
  const t = [];
  if (u.status === 'concluida') t.push(['Para revisar', 'alerta']);
  const d = dias(u.reavaliar_em);
  if (d <= 0) t.push(['Reavaliação vencida', 'ruim']);
  else t.push([`Reavaliar em ${d} dia${d > 1 ? 's' : ''}`, d <= 7 ? 'alerta' : 'ok']);
  return { chave: u.status === 'concluida' ? 'revisar' : d <= 0 ? 'reavaliar' : 'ok', tags: t, vencida: d <= 0 };
}
async function carregaLista() {
  const { data, error } = await sb.from('alunos').select('id,nome,whatsapp,sexo,data_nascimento,altura_cm,token,ativo,criado_em,avaliacoes(id,numero,status,criada_em,concluida_em,reavaliar_em)').order('nome');
  if (error) { toast('Erro: ' + error.message); return; }
  alunos = data;
  if ($('#v-aluno').classList.contains('oculto')) mostra('#v-lista');
  desenhaLista();
  // vindo da ficha do aluno (área de treinos): abre direto a avaliação dele
  const ir = new URLSearchParams(location.search).get('aluno');
  if (ir && alunos.some((x) => x.id === ir)) { history.replaceState(null, '', location.pathname); abreAluno(ir); }
}
function desenhaLista() {
  const s = alunos.map((a) => [a, situacao(a)]);
  const n = (k) => s.filter(([a, x]) => (k === 'reavaliar' ? x.vencida : x.chave === k)).length;
  $('#kpis').innerHTML = `<div class="kpi"><b>${alunos.filter((a) => a.ativo).length}</b><small>alunos ativos</small></div>
    <div class="kpi"><b style="color:var(--alerta)">${n('revisar')}</b><small>para revisar</small></div>
    <div class="kpi"><b style="color:var(--ruim)">${n('reavaliar')}</b><small>reavaliações vencidas</small></div>`;
  const b = $('#busca').value.trim().toLowerCase(), f = $('#filtro').value;
  const vis = s.filter(([a, x]) => (!b || a.nome.toLowerCase().includes(b)) && (!f || (f === 'reavaliar' ? x.vencida : x.chave === f)));
  $('#lista').innerHTML = vis.length ? vis.map(([a, x]) => `<button class="linha" data-id="${a.id}">
      <div class="av">${esc(a.nome.trim()[0] || '?').toUpperCase()}</div>
      <div class="nm"><b>${esc(a.nome)}</b><small>${(a.avaliacoes || []).length} avaliação(ões)${a.whatsapp ? ' · ' + esc(a.whatsapp) : ''}</small></div>
      <div class="tags">${x.tags.map(([t, c]) => `<span class="tag ${c}">${t}</span>`).join('')}</div></button>`).join('')
    : `<div class="card"><p>${alunos.length ? 'Nenhum aluno com esse filtro.' : 'Nenhum aluno ainda. Toque em <b>+ Novo aluno</b> para cadastrar e gerar o link da avaliação.'}</p></div>`;
  $('#lista').querySelectorAll('.linha').forEach((l) => l.onclick = () => abreAluno(l.dataset.id));
}
$('#busca').oninput = desenhaLista; $('#filtro').onchange = desenhaLista;

// ---------------- novo / editar aluno ----------------
let editando = null;
function abreModal(a = null) {
  editando = a;
  $('#mn-tit').textContent = a ? 'Editar aluno' : 'Novo aluno';
  $('#mn-nome').value = a?.nome || ''; $('#mn-whats').value = a?.whatsapp || ''; $('#mn-sexo').value = a?.sexo || '';
  $('#mn-nasc').value = a?.data_nascimento || ''; $('#mn-alt').value = a?.altura_cm || ''; $('#mn-erro').textContent = '';
  $('#m-novo').classList.remove('oculto'); $('#mn-nome').focus();
}
$('#novo').onclick = () => abreModal();
$('#mn-cancela').onclick = () => $('#m-novo').classList.add('oculto');
$('#mn-ok').onclick = async () => {
  const d = { nome: $('#mn-nome').value.trim(), whatsapp: $('#mn-whats').value.trim() || null, sexo: $('#mn-sexo').value || null,
    data_nascimento: $('#mn-nasc').value || null, altura_cm: +$('#mn-alt').value || null };
  if (!d.nome) { $('#mn-erro').textContent = 'Informe o nome.'; return; }
  if (d.altura_cm && (d.altura_cm < 100 || d.altura_cm > 230)) { $('#mn-erro').textContent = 'Altura em centímetros (ex.: 170).'; return; }
  const bt = $('#mn-ok'); if (bt.disabled) return; bt.disabled = true;
  const q = editando ? sb.from('alunos').update(d).eq('id', editando.id).select('id').single() : sb.from('alunos').insert(d).select('id').single();
  const { data, error } = await q;
  bt.disabled = false;
  if (error) { $('#mn-erro').textContent = error.message; return; }
  $('#m-novo').classList.add('oculto');
  await carregaLista();
  abreAluno(data.id);
  if (!editando) toast('Aluno cadastrado. Envie o link para ele.');
};

// ---------------- aluno ----------------
let atual = null, avSel = null;
$('#voltar').onclick = () => { mostra('#v-lista'); carregaLista(); };
async function abreAluno(id) {
  const { data: a, error } = await sb.from('alunos').select('*, avaliacoes(*, resultados(*))').eq('id', id).single();
  if (error) { toast('Erro: ' + error.message); return; }
  a.avaliacoes.sort((x, y) => x.numero - y.numero);
  atual = a;
  if (!avSel || !a.avaliacoes.find((v) => v.id === avSel)) avSel = a.avaliacoes[a.avaliacoes.length - 1]?.id || null;
  mostra('#v-aluno');
  desenhaAluno();
}
function desenhaAluno() {
  const a = atual, x = situacao(a), avs = a.avaliacoes, u = avs[avs.length - 1];
  const idade = idadeDe(a.data_nascimento);
  const msg = encodeURIComponent(`Olá, ${a.nome.split(' ')[0]}! Segue o link da sua avaliação de movimento. Faça com calma, seguindo as instruções de cada teste:\n${LINK(a.token)}`);
  const fone = (a.whatsapp || '').replace(/\D/g, '');
  const podeLiberar = !u || u.status !== 'em_andamento';
  $('#aluno').innerHTML = `
    <div class="cab"><div><h1>${esc(a.nome)}</h1>
      <p>${[a.sexo === 'F' ? 'Feminino' : a.sexo === 'M' ? 'Masculino' : null, idade ? idade + ' anos' : null, a.altura_cm ? a.altura_cm + ' cm' : null, a.peso_kg ? a.peso_kg + ' kg' : null, a.whatsapp].filter(Boolean).map(esc).join(' · ') || 'Dados completos após a anamnese'}</p>
      <div class="tags" style="justify-content:flex-start;margin-top:8px">${x.tags.map(([t, c]) => `<span class="tag ${c}">${t}</span>`).join('')}</div></div>
      <div class="acoes"><button class="btn sec peq" id="ed">Editar</button>
        ${podeLiberar && u ? '<button class="btn sec peq" id="libera">Liberar reavaliação agora</button>' : ''}
        <button class="btn sec peq" id="ativo">${a.ativo ? 'Desativar link' : 'Reativar link'}</button></div></div>
    <div class="card"><b style="font-size:14px">Link da avaliação do aluno</b>
      <div class="link"><code>${LINK(a.token)}</code><button class="btn sec peq" id="copia">Copiar</button>
      <a class="btn ok peq" target="_blank" rel="noopener" href="https://wa.me/${fone ? (fone.length <= 11 ? '55' + fone : fone) : ''}?text=${msg}">WhatsApp</a></div>
      <p style="font-size:12.5px;margin-top:8px">O aluno faz a anamnese, os 5 testes e a aeróbica (opcional) por esse link. A reavaliação abre sozinha no mesmo link após 60 dias.</p></div>
    ${avs.length >= 2 ? comparacao(avs) : ''}
    ${avs.length ? `<div class="abas">${avs.map((v) => `<button class="aba ${v.id === avSel ? 'sel' : ''}" data-v="${v.id}">Avaliação ${v.numero} · ${dataBR(v.criada_em)}</button>`).join('')}</div>` : ''}
    <div id="av">${avs.length ? '' : '<div class="card"><p>O aluno ainda não abriu o link. Envie pelo WhatsApp acima.</p></div>'}</div>`;
  $('#copia').onclick = () => { navigator.clipboard.writeText(LINK(a.token)); toast('Link copiado'); };
  $('#ed').onclick = () => abreModal(a);
  $('#ativo').onclick = async (e) => { e.currentTarget.disabled = true; const { error } = await sb.from('alunos').update({ ativo: !a.ativo }).eq('id', a.id); if (error) toast('Erro: ' + error.message); abreAluno(a.id); };
  if ($('#libera')) $('#libera').onclick = async (e) => {
    const bt = e.currentTarget; bt.disabled = true;
    const { error } = await sb.from('avaliacoes').insert({ aluno_id: a.id, numero: (u?.numero || 0) + 1 });
    if (error) { bt.disabled = false; return toast('Erro: ' + error.message); }
    toast('Reavaliação liberada. O aluno já pode fazer pelo mesmo link.'); avSel = null; abreAluno(a.id);
  };
  document.querySelectorAll('.aba').forEach((b) => b.onclick = () => { avSel = b.dataset.v; desenhaAluno(); });
  const v = avs.find((z) => z.id === avSel);
  if (v) desenhaAvaliacao(v);
}

function comparacao(avs) {
  const ultimas = avs.slice(-4);
  const nota = (v, t) => notaOk(v.resultados.find((r) => r.teste === t)?.nota);
  const seta = (n, p) => (n == null || p == null || n === p ? '' : n > p ? '<span class="seta" style="color:var(--ok)">▲</span>' : '<span class="seta" style="color:var(--ruim)">▼</span>');
  const vm = (v) => num(v.aerobico?.vmax);
  return `<div class="card"><h2>Evolução</h2><div style="overflow-x:auto"><table>
    <tr><th>Teste</th>${ultimas.map((v) => `<th>Aval. ${v.numero}<br>${dataBR(v.criada_em)}</th>`).join('')}</tr>
    ${TESTES.map(([t, nm]) => `<tr><td>${nm}</td>${ultimas.map((v, i) => { const n = nota(v, t), p = i ? nota(ultimas[i - 1], t) : null;
      return `<td>${n == null ? '<span style="color:var(--sub)">—</span>' : `<span class="nota n${n}" style="display:inline-grid;width:28px;height:28px;font-size:14px">${n}</span>${seta(n, p)}`}</td>`; }).join('')}</tr>`).join('')}
    <tr><td>Velocidade no VO2 máx.</td>${ultimas.map((v, i) => `<td>${vm(v) ? String(vm(v)).replace('.', ',') + ' km/h' + seta(vm(v), i ? vm(ultimas[i - 1]) : null) : '—'}</td>`).join('')}</tr>
  </table></div></div>`;
}

function blocoTeste(t, nm, r) {
  if (!r) return `<div class="teste"><div class="tt"><span class="nota n-">–</span><b>${nm}</b></div><ul><li>Não realizado</li></ul></div>`;
  const m = r.medidas || {};
  let linhas = '';
  if (t === 'agachamento') {
    const reps = Array.isArray(m.repeticoes) ? m.repeticoes : [];
    linhas = `<li><b>${reps.filter((x) => x.passou).length} de ${reps.length}</b> repetições dentro do ideal</li>`
      + (reps[0]?.medidas ? `<li>Tronco <b>${Math.round(reps[0].medidas.angTronco)}°</b> · canela <b>${Math.round(reps[0].medidas.angCanela)}°</b> (1ª rep.)</li>` : '')
      + (m.reteste != null ? `<li>Reteste com calcanhar apoiado: <b>${m.reteste ? 'passou' : 'não passou'}</b></li>` : '')
      + (m.dor ? '<li style="color:var(--ruim)"><b>Relatou dor</b></li>' : '');
  } else {
    linhas = (Array.isArray(m.lista) ? m.lista : []).map((x) => `<li>${esc(x.rotulo)}: <b>${esc(x.valor)}</b></li>`).join('');
  }
  const cor = { ok: 'var(--ok)', ruim: 'var(--ruim)', alerta: 'var(--alerta)' };
  const nt = notaOk(r.nota) ?? '–';
  const ach = (Array.isArray(r.achados) ? r.achados : []).filter((a) => a && a.tipo !== 'ok').map((a) => `<div class="ach" style="--c:${cor[a.tipo] || 'var(--alerta)'}"><b>${esc(a.titulo)}</b>${a.musculos ? `<br>Encurtados: ${esc(a.musculos.encurtados)}<br>Fracos: ${esc(a.musculos.fracos)}` : ''}</div>`).join('');
  return `<div class="teste"><div class="tt"><span class="nota n${nt}">${nt}</span><b>${nm}</b><small style="color:var(--sub)">${TXT_NOTA[nt] || ''}</small></div><ul>${linhas}</ul>${ach}</div>`;
}

function blocoAerobico(a) {
  if (!a) return '<p>Não realizada (opcional).</p>';
  const v = num(a.vmax), fmt = (x) => (Math.round(x * 2) / 2).toString().replace('.', ',');
  if (v == null) return '<p>Dados da aeróbica inválidos.</p>';
  const vini = num(a.vini) ?? 6, vfinal = num(a.vfinal), seg = num(a.seg) ?? 0;
  const Z = [['Zona 5', 'acima do VO2', 1.05, 1.15, '#ff4d5e'], ['Zona 4', 'VO2 máx.', 0.96, 1.02, '#ff8a3d'], ['Zona 3', 'limiar (RCT)', 0.86, 0.93, '#ffc24d'], ['Zona 2', 'aeróbico moderado', 0.72, 0.82, '#2fe08a'], ['Zona 1', 'leve', 0, 0.72, '#5cc8ff']];
  const vo2 = v <= 7 ? 3.5 + 0.1 * (v * 1000 / 60) : 3.5 + 0.2 * (v * 1000 / 60);
  const et = Object.entries(a.pse && typeof a.pse === 'object' ? a.pse : {}).map(([k, p]) => [num(k), num(p)]).filter(([k, p]) => k != null && p != null).sort((x, y) => x[0] - y[0]);
  return `<p>Velocidade no VO2 máx.: <b style="color:var(--txt)">${String(v).replace('.', ',')} km/h</b> · VO2 estimado <b style="color:var(--txt)">${Math.round(vo2)} ml/kg/min</b> · início ${vini} km/h, final ${vfinal ?? '—'} km/h (${seg >= 120 ? 'completou' : seg + ' s'})</p>
    ${Z.map(([n, d, lo, hi, c]) => `<div class="zona" style="--c:${c}"><b>${n}</b><span>${d}</span><span class="v">${lo ? fmt(v * lo) + ' a ' : 'até '}${fmt(v * hi)} km/h</span></div>`).join('')}
    ${et.length ? `<p style="margin-top:8px;font-size:13px">Esforço por etapa: ${et.map(([k, p]) => `${k} km/h → ${p}/10`).join(' · ')}</p>` : ''}`;
}

function blocoAnamnese(an) {
  if (!an) return '<p>Ainda não preenchida.</p>';
  const flags = [];
  if (riscoParq(an)) flags.push('PAR-Q+: resposta de risco cardiovascular. Exigir liberação médica antes de esforço intenso.');
  const dor = Array.isArray(an.dor) ? an.dor : [];
  if (dor.length && !dor.includes('Não sinto dor')) flags.push(`Dor atual em: ${dor.join(', ')}${num(an.dorNivel) != null ? ` (intensidade ${num(an.dorNivel)}/10)` : ''}`);
  const linhas = [];
  for (const B of BLOCOS) for (const c of B.campos) {
    let v = an[c.id];
    if (c.tipo === 'fotos' || v == null || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (Array.isArray(v)) v = v.join(', ');
    const risco = c.risco && v === 'Sim';
    linhas.push(`<div${risco ? ' style="color:var(--ruim)"' : ''}><span>${esc(c.rot)}</span>${esc(v)}</div>`);
  }
  return flags.map((f) => `<div class="flag">⚠️ ${esc(f)}</div>`).join('') + `<details><summary style="cursor:pointer;color:var(--acento);font-weight:600;font-size:14px;margin:6px 0">Ver anamnese completa</summary><div class="anam">${linhas.join('')}</div></details>`;
}

async function desenhaAvaliacao(v) {
  const res = Object.fromEntries(v.resultados.map((r) => [r.teste, r]));
  const st = { em_andamento: ['Em andamento', 'azul'], concluida: ['Enviada · para revisar', 'alerta'], revisada: ['Revisada', 'ok'] }[v.status];
  const feitos = TESTES.filter(([t]) => res[t]).length;
  $('#av').innerHTML = `
    <div class="card"><div class="cab"><div><h2 style="margin:0">Avaliação ${v.numero}</h2>
      <p>Iniciada em ${dataBR(v.criada_em)}${v.concluida_em ? ' · enviada em ' + dataBR(v.concluida_em) : ''} · reavaliação em <b style="color:var(--txt)">${dataBR(v.reavaliar_em)}</b> · ${feitos}/5 testes</p></div>
      <div class="acoes"><span class="tag ${st[1]}">${st[0]}</span></div></div></div>
    <div class="card"><h2>Anamnese</h2>${blocoAnamnese(v.anamnese)}</div>
    <div class="card"><h2>Testes de movimento</h2><div class="testes">${TESTES.map(([t, nm]) => blocoTeste(t, nm, res[t])).join('')}</div></div>
    <div class="card"><h2>Avaliação aeróbica</h2>${blocoAerobico(v.aerobico)}</div>
    <div class="card"><h2>Fotos</h2><div class="fotos" id="fotos">${v.fotos?.length ? '<p>Carregando…</p>' : '<p>Nenhuma foto enviada.</p>'}</div></div>
    <div class="card"><h2>Recomendações para o aluno</h2>
      <p style="font-size:13px;margin-bottom:8px">O aluno vê este texto no link dele.</p>
      <textarea id="reco" placeholder="Ex.: Mobilidade de tornozelo 3x por semana; alongamento de peitoral menor; treinos de zona 2 em 11-12 km/h…">${esc(v.recomendacoes || '')}</textarea>
      <h3>Observações internas (só você vê)</h3>
      <textarea id="obs" style="min-height:80px">${esc(v.observacoes_treinador || '')}</textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
        <button class="btn pri" id="salva-reco">Salvar</button>
        ${v.status !== 'revisada' ? '<button class="btn ok" id="revisada">Salvar e marcar como revisada</button>' : ''}
      </div></div>`;
  const salva = async (revisada) => {
    const bts = [$('#salva-reco'), $('#revisada')].filter(Boolean);
    if (bts.some((b) => b.disabled)) return;
    bts.forEach((b) => { b.disabled = true; });
    const d = { recomendacoes: $('#reco').value.trim() || null, observacoes_treinador: $('#obs').value.trim() || null };
    if (revisada) d.status = 'revisada';
    const { error } = await sb.from('avaliacoes').update(d).eq('id', v.id);
    bts.forEach((b) => { b.disabled = false; });
    if (error) return toast('Erro: ' + error.message);
    toast(revisada ? 'Avaliação revisada ✓' : 'Salvo ✓'); abreAluno(atual.id);
  };
  $('#salva-reco').onclick = () => salva(false);
  if ($('#revisada')) $('#revisada').onclick = () => salva(true);
  if (v.fotos?.length) {
    const { data, error } = await sb.storage.from('fotos').createSignedUrls(v.fotos, 3600);
    if (avSel !== v.id || !$('#fotos')) return; // o professor já trocou de aba
    $('#fotos').innerHTML = error ? `<p>Erro ao carregar fotos: ${esc(error.message)}</p>` : data.filter((f) => f.signedUrl).map((f) => `<a href="${esc(f.signedUrl)}" target="_blank" rel="noopener noreferrer"><img src="${esc(f.signedUrl)}" alt="foto do aluno" loading="lazy"></a>`).join('');
  }
}
