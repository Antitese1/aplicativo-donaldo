// Anamnese em blocos (dados, PAR-Q+, dor, saúde, treino). Respostas salvas no aparelho.
export const REGIOES_DOR = ['Pescoço', 'Ombro esq.', 'Ombro dir.', 'Cotovelo/punho', 'Coluna torácica', 'Lombar', 'Quadril esq.', 'Quadril dir.', 'Joelho esq.', 'Joelho dir.', 'Tornozelo/pé esq.', 'Tornozelo/pé dir.'];

const SN = ['Sim', 'Não'];
export const BLOCOS = [
  { titulo: 'Seus dados', desc: 'Usados para personalizar os testes e o seu treino.', campos: [
    { id: 'consentimento', rot: 'Autorizo meu professor a usar meus dados de saúde, respostas e fotos apenas para a minha avaliação e o meu treino', tipo: 'radio', ops: ['Li e autorizo'], obr: true,
      nota: 'Exigido pela LGPD (dados de saúde). Seus vídeos dos testes são analisados no próprio celular e não são enviados; só as notas e medidas vão ao professor. Você pode pedir a exclusão dos seus dados a ele quando quiser.' },
    { id: 'nome', rot: 'Nome completo', tipo: 'text', obr: true },
    { id: 'nasc', rot: 'Data de nascimento', tipo: 'date', obr: true },
    { id: 'sexo', rot: 'Sexo', tipo: 'radio', ops: ['Feminino', 'Masculino'], obr: true },
    { id: 'altura', rot: 'Altura (cm)', tipo: 'number', obr: true, ph: 'ex.: 170' },
    { id: 'peso', rot: 'Peso (kg)', tipo: 'number', obr: true, ph: 'ex.: 70' },
    { id: 'whats', rot: 'WhatsApp', tipo: 'tel', obr: true },
    { id: 'insta', rot: 'Instagram', tipo: 'text' },
    { id: 'email', rot: 'E-mail', tipo: 'email' },
  ] },
  { titulo: 'Liberação para exercício', desc: 'Questionário PAR-Q+. Responda com sinceridade: ele garante sua segurança nos testes.', campos: [
    { id: 'pq1', rot: 'Algum médico já disse que você tem problema no coração ou pressão alta?', tipo: 'radio', ops: SN, obr: true, risco: true },
    { id: 'pq2', rot: 'Você sente dor no peito em repouso, no dia a dia ou ao fazer atividade física?', tipo: 'radio', ops: SN, obr: true, risco: true },
    { id: 'pq3', rot: 'Nos últimos 12 meses, você perdeu o equilíbrio por tontura ou desmaiou?', tipo: 'radio', ops: SN, obr: true, risco: true, nota: 'Não conte tontura por respiração ofegante durante exercício intenso.' },
    { id: 'pq4', rot: 'Tem alguma outra doença crônica diagnosticada (além de coração e pressão)?', tipo: 'radio', ops: SN, obr: true },
    { id: 'pq5', rot: 'Toma algum remédio de uso contínuo?', tipo: 'radio', ops: SN, obr: true },
    { id: 'pq6', rot: 'Tem problema em osso, articulação ou músculo que pode piorar com exercício?', tipo: 'radio', ops: SN, obr: true },
    { id: 'pq7', rot: 'Algum médico já disse que você só deve fazer exercício com supervisão médica?', tipo: 'radio', ops: SN, obr: true, risco: true },
    { id: 'remedios', rot: 'Se toma remédios, quais?', tipo: 'text', se: ['pq5', 'Sim'] },
    { id: 'diag', rot: 'Quais doenças ou diagnósticos?', tipo: 'text', se: ['pq4', 'Sim'] },
  ] },
  { titulo: 'Dores e lesões', desc: 'Marque onde você sente dor hoje. Isso ajuda a interpretar os testes de movimento.', campos: [
    { id: 'dor', rot: 'Onde você sente dor atualmente?', tipo: 'dor' },
    { id: 'dorNivel', rot: 'Intensidade da dor (0 = nenhuma, 10 = máxima)', tipo: 'escala', se: ['dor', '*'] },
    { id: 'lesoes', rot: 'Já teve lesão ou fez cirurgia? Quais e quando?', tipo: 'textarea' },
  ] },
  { titulo: 'Saúde e hábitos', desc: '', campos: [
    { id: 'familia', rot: 'Doenças na família', tipo: 'check', ops: ['Pressão alta', 'Cardiopatia', 'Diabetes tipo 1', 'Diabetes tipo 2', 'Câncer', 'Outras', 'Nenhuma'] },
    { id: 'fuma', rot: 'Fuma?', tipo: 'radio', ops: SN },
    { id: 'alcool', rot: 'Consumo de álcool', tipo: 'radio', ops: ['Não bebo', 'Socialmente (fim de semana)', 'Várias vezes na semana'] },
    { id: 'sonoH', rot: 'Quantas horas dorme por noite?', tipo: 'number', ph: 'ex.: 7' },
    { id: 'sono', rot: 'Qualidade do sono', tipo: 'radio', ops: ['Bom', 'Médio', 'Ruim'] },
    { id: 'estresse', rot: 'Nível de estresse no dia a dia (0 a 10)', tipo: 'escala' },
    { id: 'agua', rot: 'Quantos litros de água bebe por dia?', tipo: 'number', ph: 'ex.: 2' },
    { id: 'intestino', rot: 'Funcionamento do intestino', tipo: 'radio', ops: ['Todo dia', 'A cada 2 dias', 'Menos que isso'] },
    { id: 'dieta', rot: 'Faz dieta ou usa suplementos? Quais?', tipo: 'text' },
    { id: 'nutri', rot: 'É acompanhado(a) por nutricionista?', tipo: 'radio', ops: SN },
    { id: 'ciclo', rot: 'Ciclo menstrual', tipo: 'radio', ops: ['Regular', 'Irregular', 'Uso anticoncepcional', 'Menopausa', 'Gestante', 'Prefiro não responder'], soF: true },
  ] },
  { titulo: 'Treino e objetivo', desc: '', campos: [
    { id: 'objetivo', rot: 'Objetivo principal', tipo: 'radio', ops: ['Emagrecimento / definição', 'Hipertrofia (ganho de massa)', 'Condicionamento físico', 'Saúde e qualidade de vida', 'Performance esportiva'], obr: true },
    { id: 'profissao', rot: 'Profissão', tipo: 'text' },
    { id: 'sentado', rot: 'Horas sentado(a) por dia', tipo: 'number', ph: 'ex.: 8' },
    { id: 'ativDias', rot: 'Hoje, quantos dias por semana faz atividade física?', tipo: 'radio', ops: ['0', '1', '2', '3', '4', '5', '6', '7'] },
    { id: 'ativMin', rot: 'Quantos minutos por dia, em média?', tipo: 'number', ph: 'ex.: 60', se: ['ativDias', '!0'] },
    { id: 'tempo', rot: 'Há quanto tempo treina sem parar?', tipo: 'radio', ops: ['Nunca treinei', 'Estava parado(a) e estou voltando', 'Menos de 6 meses', '6 meses a 1 ano e meio', 'Mais de 1 ano e meio'] },
    { id: 'corre', rot: 'Você corre?', tipo: 'radio', ops: ['Não', 'Às vezes', 'Regularmente'] },
    { id: 'vezes', rot: 'Quantas vezes por semana pretende treinar?', tipo: 'radio', ops: ['2x', '3x', '4x', '5x', '6x', '7x'] },
    { id: 'diasSem', rot: 'Quais dias?', tipo: 'check', ops: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] },
    { id: 'horario', rot: 'Horário que pretende treinar', tipo: 'time' },
    { id: 'local', rot: 'Onde vai treinar?', tipo: 'check', ops: ['Academia', 'Casa', 'Ao ar livre'] },
    { id: 'dificuldade', rot: 'Qual sua maior dificuldade para atingir seus objetivos?', tipo: 'textarea' },
    { id: 'essencial', rot: 'O que mais vai te ajudar no dia a dia?', tipo: 'check', ops: ['Ter mais energia', 'Emagrecer', 'Melhorar a produtividade', 'Melhorar a alimentação', 'Aproveitar a família com mais saúde'] },
    { id: 'empenho', rot: 'Você está empenhado(a) para essa mudança?', tipo: 'radio', ops: ['Sim, muito!', 'Mais ou menos', 'Bem pouco'] },
    { id: 'origem', rot: 'Como chegou até aqui?', tipo: 'radio', ops: ['Indicação de amigo', 'Instagram', 'Indicação de parceiro', 'Outro'] },
    { id: 'rotina', rot: 'Descreva sua rotina do dia (opcional)', tipo: 'textarea' },
    { id: 'fotos', rot: '3 fotos: de frente, de lado e de costas', tipo: 'fotos' },
  ] },
];

export const riscoParq = (r) => ['pq1', 'pq2', 'pq3', 'pq7'].some((k) => r[k] === 'Sim');
export const idadeDe = (nasc) => { if (!nasc) return null; const d = new Date(nasc), h = new Date(); let a = h.getFullYear() - d.getFullYear(); if (h < new Date(h.getFullYear(), d.getMonth(), d.getDate())) a--; return a; };

function visivel(c, r) {
  if (c.soF && r.sexo !== 'Feminino') return false;
  if (!c.se) return true;
  const [k, v] = c.se, x = r[k];
  if (v === '*') return Array.isArray(x) ? x.length > 0 : !!x;
  if (v.startsWith('!')) return x != null && x !== '' && x !== v.slice(1);
  return x === v;
}

export function criaAnamnese(el, { inicial = {}, aoSalvar, aoSair }) {
  const r = { ...inicial };
  let b = 0;
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function campo(c) {
    const v = r[c.id];
    const rot = `<div class="an-rot" id="rot-${c.id}">${c.rot}${c.obr ? ' <i aria-label="obrigatório">*</i>' : ''}</div>${c.nota ? `<small class="an-nota">${c.nota}</small>` : ''}`;
    if (['text', 'number', 'date', 'tel', 'email', 'time'].includes(c.tipo))
      return `${rot}<input class="an-in" aria-labelledby="rot-${c.id}" data-c="${c.id}" type="${c.tipo}" ${c.tipo === 'number' ? 'inputmode="decimal"' : ''} placeholder="${c.ph || ''}" value="${esc(v)}">`;
    if (c.tipo === 'textarea') return `${rot}<textarea class="an-in" aria-labelledby="rot-${c.id}" data-c="${c.id}" rows="3">${esc(v)}</textarea>`;
    if (c.tipo === 'radio' || c.tipo === 'check' || c.tipo === 'dor') {
      const ops = c.tipo === 'dor' ? [...REGIOES_DOR, 'Não sinto dor'] : c.ops;
      const sel = (o) => (c.tipo === 'radio' ? v === o : (v || []).includes(o));
      return `${rot}<div class="an-ops" role="group" aria-labelledby="rot-${c.id}">${ops.map((o) => `<button type="button" class="an-op ${sel(o) ? 'sel' : ''}" aria-pressed="${sel(o)}" data-c="${c.id}" data-o="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
    }
    if (c.tipo === 'escala') return `${rot}<div class="an-ops an-esc">${[...Array(11)].map((_, i) => `<button type="button" class="an-op ${v === i ? 'sel' : ''}" data-c="${c.id}" data-o="${i}">${i}</button>`).join('')}</div>`;
    if (c.tipo === 'fotos') return `${rot}<label class="btn sec" style="margin-top:6px">📷 Escolher fotos<input type="file" accept="image/*" multiple data-c="${c.id}" hidden></label><small class="an-nota">${r.fotosN ? `${r.fotosN} foto(s) selecionada(s).` : 'Roupa de treino, corpo inteiro, fundo neutro.'}</small>`;
    return '';
  }

  function desenha() {
    const B = BLOCOS[b];
    el.innerHTML = `<div class="an-prog">${BLOCOS.map((_, i) => `<span class="${i <= b ? 'on' : ''}"></span>`).join('')}</div>
      <span class="tag">Anamnese · ${b + 1} de ${BLOCOS.length}</span><h1>${B.titulo}</h1>${B.desc ? `<p>${B.desc}</p>` : ''}
      <div class="card">${B.campos.filter((c) => visivel(c, r)).map((c) => `<div class="an-campo">${campo(c)}</div>`).join('')}</div>
      <div id="an-erro" class="erro" role="alert"></div>
      <button class="btn pri" id="an-prox">${b === BLOCOS.length - 1 ? 'Concluir anamnese' : 'Continuar'}</button>
      <button class="btn sec" id="an-volta">${b === 0 ? 'Voltar ao início' : 'Voltar'}</button>`;
    el.querySelectorAll('input.an-in, textarea.an-in').forEach((i) => i.addEventListener('input', () => {
      r[i.dataset.c] = i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value;
    }));
    el.querySelectorAll('.an-op').forEach((o) => o.onclick = () => {
      const c = BLOCOS[b].campos.find((x) => x.id === o.dataset.c), val = c.tipo === 'escala' ? +o.dataset.o : o.dataset.o;
      if (c.tipo === 'radio' || c.tipo === 'escala') r[c.id] = val;
      if (c.id === 'consentimento') r.consentimentoEm = new Date().toISOString();
      else {
        let a = r[c.id] || [];
        const nenhum = (x) => x === 'Nenhuma' || x === 'Não sinto dor';
        if (a.includes(val)) a = a.filter((x) => x !== val);
        else a = nenhum(val) ? [val] : [...a.filter((x) => !nenhum(x)), val];
        r[c.id] = a;
        if (c.tipo === 'dor' && (a.length === 0 || a.includes('Não sinto dor'))) delete r.dorNivel;
      }
      desenha();
    });
    el.querySelectorAll('input[type=file]').forEach((f) => f.onchange = () => { r.fotosN = f.files.length; aoSalvar?.(r, f.files); desenha(); });
    el.querySelector('#an-prox').onclick = () => {
      const falta = BLOCOS[b].campos.filter((c) => c.obr && visivel(c, r) && (r[c.id] == null || r[c.id] === ''));
      if (falta.length) { el.querySelector('#an-erro').textContent = `Falta responder: ${falta.map((c) => c.rot).join(' · ')}`; return; }
      aoSalvar?.(r);
      if (b < BLOCOS.length - 1) { b++; desenha(); scrollTo({ top: 0, behavior: 'smooth' }); }
      else { r.concluida = new Date().toLocaleDateString('sv-SE'); aoSalvar?.(r); aoSair?.(true); }
    };
    el.querySelector('#an-volta').onclick = () => { aoSalvar?.(r); if (b === 0) aoSair?.(false); else { b--; desenha(); scrollTo({ top: 0 }); } };
  }
  desenha();
}
