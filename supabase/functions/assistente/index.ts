// Assistente do treino: 3a troca de exercício (foto opcional do aparelho) · 3b adaptar o treino do dia (viagem) · 3c dúvidas (chat).
// Só o aluno logado chama, e só para exercícios do próprio treino. A chave da IA vem do ambiente (ANTHROPIC_API_KEY), nunca do código.
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { METODOLOGIA } from './metodologia.ts';

const MODELO = 'claude-haiku-5-5';
const LIMITE_DIA = 30;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
// aceita também o nome salvo com erro de digitação no cofre
const chaveIA = () => Deno.env.get('ANTHROPIC_API_KEY') || Deno.env.get('ANTHOPIC_API_KEY') || '';
const norm = (s: string) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const SISTEMA = `Você é o assistente de treino do app do personal trainer Donaldo Monteiro (Shape 12).
O aluno está no meio do treino e precisa trocar um exercício só por hoje.
Regras:
- Escolha de 1 a 3 substitutos SOMENTE da lista de exercícios fornecida, usando o código exato (ex.: E12). Nunca invente exercício.
- Priorize o mesmo grupo muscular e o mesmo padrão de movimento do original.
- Se houver foto, identifique o aparelho ou equipamento e prefira exercícios que dá para fazer nele. Se a foto não mostrar equipamento de academia, diga isso na mensagem.
- Leve em conta o motivo da troca.
- Escreva em português do Brasil, curto, simples e direto (o aluno está treinando). "por_que" com no máximo 12 palavras.
- Não fale de dieta, remédio nem diagnóstico. Se o aluno citar dor ou lesão, a mensagem deve dizer para parar o exercício e falar com o personal.
Responda chamando a ferramenta "sugerir".`;

const FERRAMENTA = {
  name: 'sugerir',
  description: 'Devolve as sugestões de troca para o aluno.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      aparelho: { type: 'string', description: 'O que aparece na foto (vazio se não houver foto).' },
      mensagem: { type: 'string', description: 'Uma frase curta para o aluno.' },
      sugestoes: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: { id: { type: 'string', description: 'Código do exercício na lista, ex.: E12.' }, por_que: { type: 'string' } },
          required: ['id', 'por_que'],
        },
      },
    },
    required: ['aparelho', 'mensagem', 'sugestoes'],
  },
};

const SISTEMA_VIAGEM = `Você é o assistente de treino do app do personal trainer Donaldo Monteiro (Shape 12).
O aluno está viajando ou fora da academia de sempre e quer adaptar SÓ o treino de hoje ao que tem disponível e ao tempo que tem.
Regras:
- Devolva um item para CADA exercício do treino, na mesma ordem, com o código exato do treino (T1, T2…) em te_id.
- acao "manter" quando dá para fazer igual; "trocar" quando precisa de outro exercício; "tirar" só se não couber no tempo.
- Para trocar, prefira um exercício da biblioteca (código exato, ex.: E12, em exercicio_id) que dê para fazer com o equipamento disponível. Se nenhum da lista servir, deixe exercicio_id vazio e escreva em nome_livre um exercício simples e conhecido (ex.: "Agachamento livre", "Remada com elástico").
- Mantenha o mesmo grupo muscular e, quando possível, o método do personal (pirâmide, rest pause etc.).
- Ajuste ao tempo: conte cerca de 2 minutos por série, já com o descanso. Reduza séries antes de tirar exercícios.
- Sem carga externa (peso do corpo ou elástico), use mais repetições (12 a 20) ou tempo.
- "linhas" é a lista de séries de hoje: reps em texto curto (ex.: "15", "12-15", "30 seg") e intervalo (ex.: "60s"). Para "tirar", linhas vazia.
- Português do Brasil, curto e direto. "por_que" com no máximo 10 palavras. "mensagem" com uma frase de incentivo e o tempo estimado.
- Não fale de dieta, remédio nem diagnóstico.
- Siga a metodologia do Donaldo abaixo (prioridades, métodos por fase, músculos grandes primeiro).
Responda chamando a ferramenta "adaptar".

${METODOLOGIA}`;

const FERRAMENTA_VIAGEM = {
  name: 'adaptar',
  description: 'Devolve o treino de hoje adaptado.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    properties: {
      mensagem: { type: 'string' },
      exercicios: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            te_id: { type: 'string' },
            acao: { type: 'string', enum: ['manter', 'trocar', 'tirar'] },
            exercicio_id: { type: 'string' },
            nome_livre: { type: 'string' },
            por_que: { type: 'string' },
            linhas: {
              type: 'array',
              items: { type: 'object', additionalProperties: false, properties: { reps: { type: 'string' }, intervalo: { type: 'string' } }, required: ['reps', 'intervalo'] },
            },
          },
          required: ['te_id', 'acao', 'exercicio_id', 'nome_livre', 'por_que', 'linhas'],
        },
      },
    },
    required: ['mensagem', 'exercicios'],
  },
};

// deno-lint-ignore no-explicit-any
async function viagem(admin: any, al: any, body: any) {
  const { treino_id, local, tempo, nota, foto } = body;
  const { data: t } = await admin.from('treinos').select('id,nome,grupo,rotinas(aluno_id),treino_exercicios(id,ordem,linhas,series,metodo,exercicios(id,nome,grupo_muscular,equipamento))').eq('id', treino_id).maybeSingle();
  if (!t || t.rotinas?.aluno_id !== al.id) return json({ erro: 'Treino não encontrado.' }, 404);
  const chave = chaveIA();
  if (!chave) return json({ erro: 'O assistente ainda não está ligado. Fale com seu personal.' }, 400);
  const { data: n } = await admin.rpc('ia_conta_uso', { p_aluno: al.id });
  if ((n as number) > LIMITE_DIA) return json({ erro: 'Você atingiu o limite de hoje do assistente.' }, 429);

  const itens = [...(t.treino_exercicios || [])].sort((a: { ordem: number }, b: { ordem: number }) => a.ordem - b.ordem);
  const { data: lib } = await admin.from('exercicios').select('id,nome,grupo_muscular,equipamento,video_url,instrucoes').eq('treinador_id', al.treinador_id);
  // deno-lint-ignore no-explicit-any
  const porId = new Map((lib || []).map((e: any) => [e.id, e]));
  // códigos curtos no lugar dos UUIDs (a IA errava ao copiar 141 UUIDs e o treino não mudava)
  // deno-lint-ignore no-explicit-any
  const libCod = new Map((lib || []).map((e: any, i: number) => ['E' + (i + 1), e]));
  const teCod = new Map(itens.map((it: { id: string }, i: number) => ['T' + (i + 1), it.id]));
  const cod = (x: unknown) => String(x || '').trim().toUpperCase();
  // deno-lint-ignore no-explicit-any
  const serie = (it: any) => (Array.isArray(it.linhas) && it.linhas.length ? it.linhas.map((l: { reps?: string; intervalo?: string }) => `${l.reps || '?'} (${l.intervalo || '-'})`).join(' / ') : it.series || '3 séries');
  const texto = `Treino de hoje: ${t.nome}${t.grupo ? ' (' + t.grupo + ')' : ''}.
Onde o aluno está / o que tem: ${String(local || 'não informado').slice(0, 200)}.
Tempo disponível: ${String(tempo || 'não informado').slice(0, 40)}.
${nota ? 'Observação do aluno: ' + String(nota).slice(0, 300) + '\n' : ''}${foto ? 'A foto anexada mostra o espaço/equipamento disponível.\n' : ''}
Exercícios do treino (código | nome | grupo | equipamento | séries | método):
${itens.map((it: any, i: number) => `T${i + 1} | ${it.exercicios?.nome} | ${it.exercicios?.grupo_muscular || '-'} | ${it.exercicios?.equipamento || '-'} | ${serie(it)} | ${it.metodo ? it.metodo.split(':')[0] : '-'}`).join('\n')}

Biblioteca do personal (código | nome | grupo | equipamento):
${(lib || []).map((e: any, i: number) => `E${i + 1} | ${e.nome} | ${e.grupo_muscular || '-'} | ${e.equipamento || '-'}`).join('\n')}`;

  // deno-lint-ignore no-explicit-any
  const conteudo: any[] = [];
  if (foto && typeof foto === 'string' && foto.length < 2_000_000) conteudo.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: foto.replace(/^data:image\/\w+;base64,/, '') } });
  conteudo.push({ type: 'text', text: texto });
  const ia = new Anthropic({ apiKey: chave });
  const r = await ia.messages.create({
    model: MODELO, max_tokens: 4000, system: SISTEMA_VIAGEM, tools: [FERRAMENTA_VIAGEM],
    output_config: { effort: 'low' }, messages: [{ role: 'user', content: conteudo }],
  // deno-lint-ignore no-explicit-any
  } as any);
  // deno-lint-ignore no-explicit-any
  const uso = (r.content as any[]).find((b) => b.type === 'tool_use' && b.name === 'adaptar');
  if (!uso) return json({ erro: 'Não consegui adaptar agora. Tente de novo.' }, 502);
  const ids = new Set(itens.map((it: { id: string }) => it.id));
  let falhas = 0;
  // deno-lint-ignore no-explicit-any
  const lista = (uso.input.exercicios || []).map((x: any) => ({ ...x, te_id: teCod.get(cod(x.te_id)) || x.te_id })).filter((x: any) => ids.has(x.te_id)).map((x: any) => {
    const ex = x.acao === 'trocar' ? (libCod.get(cod(x.exercicio_id)) || porId.get(x.exercicio_id) || (x.nome_livre ? { id: null, nome: x.nome_livre, video_url: null, instrucoes: null } : null)) : null;
    if (x.acao === 'trocar' && !ex) falhas++;
    return {
      te_id: x.te_id, acao: x.acao === 'trocar' && !ex ? 'manter' : x.acao, por_que: x.por_que || '',
      // deno-lint-ignore no-explicit-any
      ex: ex ? { id: (ex as any).id, nome: (ex as any).nome, video_url: (ex as any).video_url || null, instrucoes: (ex as any).instrucoes || null } : null,
      linhas: (x.linhas || []).slice(0, 6).map((l: { reps: string; intervalo: string }) => ({ reps: String(l.reps || '').slice(0, 40), intervalo: String(l.intervalo || '').slice(0, 12) })),
    };
  });
  console.log('viagem', { itens: itens.length, voltou: lista.length, trocas: lista.filter((x: any) => x.acao === 'trocar').length, tirados: lista.filter((x: any) => x.acao === 'tirar').length, falhas, stop: r.stop_reason });
  if (!lista.length) return json({ erro: 'Não consegui adaptar agora. Tente de novo.' }, 502);
  return json({ ia: true, mensagem: uso.input.mensagem || '', exercicios: lista });
}

const SISTEMA_DUVIDA = `Você é o assistente de treino do app do personal trainer Donaldo Monteiro (Shape 12). Você conversa com um ALUNO dele sobre o treino que o Donaldo montou.
Como responder:
- Responda EXATAMENTE o que o aluno perguntou, usando o treino e o histórico dele abaixo (cite o nome do treino, do exercício, as séries e as cargas dele quando ajudar).
- Português do Brasil, simples, como um personal falando no WhatsApp. No máximo 4 frases ou uma lista curta.
- NÃO acrescente conselho que o aluno não pediu (descanso, aeróbico, avisar se sentir dor etc.). Termine quando a pergunta estiver respondida.
- Se a pergunta for vaga, faça UMA pergunta curta para entender melhor, em vez de responder genérico.
- Seja útil antes de mandar falar com o Donaldo. Ex.: "não vou conseguir treinar todos os dias" → explique como seguir a sequência dos treinos nos dias que tiver (o treino é em sequência: Treino 1, 2, 3…, não por dia da semana; se faltar, continua do próximo). Só mande para o Donaldo quando for de fato mudar o planejamento (trocar a divisão, juntar treinos, novo objetivo), e diga o que perguntar a ele.
- Respeite o que o personal prescreveu: não mude séries, método, divisão nem frequência. Pode sugerir pequenos ajustes do dia (ordem dos exercícios quando o aparelho está ocupado, carga dentro das repetições pedidas).
- Carga: se fez todas as repetições com boa execução e sobrou fôlego, pode subir um pouco (2 a 5%); se não completou, mantém. "A técnica precede a carga."
- Assuntos fora do treino (dieta, suplemento, remédio, diagnóstico, treino para outra pessoa): diga em UMA frase que isso é com o Donaldo ou outro profissional, sem sermão.
- Dor, lesão, tontura, falta de ar ou mal-estar: diga para parar o exercício e falar com o Donaldo pelo WhatsApp. Não tente tratar.
- O Donaldo é o personal. Trate o aluno pelo primeiro nome dele. Não invente informação sobre o aluno.
- Use a metodologia do Donaldo abaixo para responder e explicar o porquê das coisas (ex.: por que séries múltiplas no começo, por que full body, como seguir a sequência numa semana curta). Não despeje teoria: só o pedaço que responde à pergunta.

${METODOLOGIA}`;

// deno-lint-ignore no-explicit-any
async function duvida(admin: any, al: any, body: any) {
  const pergunta = String(body.pergunta || '').trim().slice(0, 600);
  if (!pergunta) return json({ erro: 'Escreva sua dúvida.' }, 400);
  const chave = chaveIA();
  if (!chave) return json({ erro: 'O assistente ainda não está ligado. Fale com seu personal.' }, 400);
  const { data: n } = await admin.rpc('ia_conta_uso', { p_aluno: al.id });
  if ((n as number) > LIMITE_DIA) return json({ erro: 'Você atingiu o limite de hoje do assistente. Fale com seu personal pelo WhatsApp.' }, 429);

  const [{ data: rots }, { data: ses }] = await Promise.all([
    admin.from('rotinas').select('nome,objetivo,orientacoes,treinos(ordem,nome,grupo,orientacoes,treino_exercicios(ordem,linhas,series,metodo,observacao,exercicios(nome)))').eq('aluno_id', al.id).eq('ativa', true).order('criado_em', { ascending: false }).limit(1),
    admin.from('sessoes').select('data,treino_nome,feitos,total_exercicios,volume_kg,esforco,comentario,sessao_exercicios(exercicio_nome,series)').eq('aluno_id', al.id).order('concluida_em', { ascending: false }).limit(4),
  ]);
  const rot = rots?.[0];
  // deno-lint-ignore no-explicit-any
  const lin = (it: any) => (Array.isArray(it.linhas) && it.linhas.length ? it.linhas.map((l: any) => `${l.reps || '?'}${l.carga ? ' ' + l.carga : ''}${l.intervalo ? ' (' + l.intervalo + ')' : ''}`).join(' / ') : it.series || '');
  // deno-lint-ignore no-explicit-any
  const treinos = (rot?.treinos || []).sort((a: any, b: any) => a.ordem - b.ordem).map((t: any) => `${t.nome}${t.grupo ? ' (' + t.grupo + ')' : ''}${t.orientacoes ? ' · orientação: ' + t.orientacoes : ''}\n` +
    // deno-lint-ignore no-explicit-any
    (t.treino_exercicios || []).sort((a: any, b: any) => a.ordem - b.ordem).map((it: any) => `  - ${it.exercicios?.nome}: ${lin(it)}${it.metodo ? ' · método: ' + it.metodo.slice(0, 160) : ''}${it.observacao ? ' · obs: ' + it.observacao.slice(0, 120) : ''}`).join('\n')).join('\n');
  // deno-lint-ignore no-explicit-any
  const hist = (ses || []).map((s: any) => `${s.data} · ${s.treino_nome}: ${s.feitos}/${s.total_exercicios} exercícios, ${Math.round(s.volume_kg || 0)} kg${s.esforco != null ? ', esforço ' + s.esforco + '/10' : ''}${s.comentario ? ', comentou: "' + String(s.comentario).slice(0, 100) + '"' : ''}\n` +
    // deno-lint-ignore no-explicit-any
    (s.sessao_exercicios || []).slice(0, 10).map((x: any) => `  - ${x.exercicio_nome}: ${(x.series || []).filter((z: any) => z.feita).map((z: any) => `${z.carga ?? '-'}kg x ${z.reps ?? '-'}`).join(', ')}`).join('\n')).join('\n');
  const contexto = `Aluno: ${al.nome}.
Rotina atual: ${rot ? rot.nome + (rot.objetivo ? ' · objetivo: ' + rot.objetivo : '') + (rot.orientacoes ? '\nOrientações do personal: ' + rot.orientacoes.slice(0, 500) : '') : 'nenhuma liberada'}
Treinos:
${treinos || '-'}

Últimos treinos feitos:
${hist || 'nenhum ainda'}`;

  // conversa: últimas mensagens que o app mandou (texto puro)
  // deno-lint-ignore no-explicit-any
  const antes = (Array.isArray(body.historico) ? body.historico : []).slice(-8).map((m: any) => ({ role: m.de === 'ia' ? 'assistant' : 'user', content: String(m.txt || '').slice(0, 800) })).filter((m: any) => m.content);
  while (antes.length && antes[0].role !== 'user') antes.shift();
  const msgs = [...antes, { role: 'user', content: pergunta }]
    // junta mensagens seguidas do mesmo lado
    // deno-lint-ignore no-explicit-any
    .reduce((acc: any[], m: any) => { if (acc.length && acc[acc.length - 1].role === m.role) acc[acc.length - 1].content += '\n' + m.content; else acc.push({ ...m }); return acc; }, []);

  const ia = new Anthropic({ apiKey: chave });
  const r = await ia.messages.create({
    model: MODELO, max_tokens: 1500, system: SISTEMA_DUVIDA + '\n\n' + contexto,
    output_config: { effort: 'medium' }, messages: msgs,
  // deno-lint-ignore no-explicit-any
  } as any);
  // deno-lint-ignore no-explicit-any
  const resposta = (r.content as any[]).filter((b) => b.type === 'text').map((b) => b.text).join('').trim() || 'Não consegui responder agora. Tente de novo ou fale com seu personal.';
  const dor = /(^|[^a-zà-ú])(dor|dores|doi|dói|doeu|doendo|lesão|lesao|lesionei|machuc\w*|tontura|tont[oa]|falta de ar|formig\w*)([^a-zà-ú]|$)/i.test(pergunta);
  await admin.from('duvidas').insert({ aluno_id: al.id, pergunta, resposta, dor });
  return json({ resposta, dor });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: quem } = await admin.auth.getUser(jwt);
    if (!quem?.user) return json({ erro: 'Entre de novo no app.' }, 401);
    const body = await req.json();
    // teste da chave (só o personal): responde se a IA está ligada
    if (body.acao === 'ping') {
      const { count } = await admin.from('alunos').select('id', { count: 'exact', head: true }).eq('treinador_id', quem.user.id);
      if (!count) return json({ erro: 'Só o personal.' }, 403);
      const chave = chaveIA(); if (!chave) return json({ ok: false, motivo: 'sem chave' });
      try {
        // deno-lint-ignore no-explicit-any
        const r = await new Anthropic({ apiKey: chave }).messages.create({ model: MODELO, max_tokens: 50, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Responda só: ok' }] } as any);
        return json({ ok: true, stop: r.stop_reason });
      } catch (e) { return json({ ok: false, motivo: String((e as Error)?.message || e).slice(0, 300) }); }
    }
    const { data: al } = await admin.from('alunos').select('id,nome,treinador_id').eq('user_id', quem.user.id).maybeSingle();
    if (!al) return json({ erro: 'Cadastro não encontrado.' }, 403);

    if (body.acao === 'viagem') return await viagem(admin, al, body);
    if (body.acao === 'duvida') return await duvida(admin, al, body);
    const { te_id, motivo, foto } = body;
    const { data: te } = await admin.from('treino_exercicios')
      .select('id,linhas,series,metodo,exercicios(id,nome,grupo_muscular,equipamento),treinos(nome,rotinas(aluno_id))').eq('id', te_id).maybeSingle();
    // deno-lint-ignore no-explicit-any
    const t: any = te;
    if (!t || t.treinos?.rotinas?.aluno_id !== al.id) return json({ erro: 'Exercício não encontrado no seu treino.' }, 404);
    const orig = t.exercicios;

    const { data: lib } = await admin.from('exercicios').select('id,nome,grupo_muscular,equipamento,video_url,instrucoes').eq('treinador_id', al.treinador_id);
    const todos = (lib || []).filter((e) => e.id !== orig.id);
    const mesmo = todos.filter((e) => e.grupo_muscular && e.grupo_muscular === orig.grupo_muscular);
    const candidatos = (mesmo.length >= 3 ? mesmo : todos).slice(0, 120);
    const porId = new Map(todos.map((e) => [e.id, e]));
    // a IA recebe códigos curtos (E1, E2…): copiar UUID longo ela erra
    const porCod = new Map(candidatos.map((e, i) => ['E' + (i + 1), e.id]));
    const monta = (lista: { id: string; por_que: string }[]) => lista.map((s) => ({ ...porId.get(s.id)!, por_que: s.por_que })).filter((x) => x.id);

    // sem IA (chave não configurada ou limite do dia): mesmo grupo muscular, nome parecido primeiro
    const semIA = (aviso: string) => {
      const palavras = norm(orig.nome).split(/\W+/).filter((w) => w.length > 3);
      const nota = (e: { nome: string }) => palavras.filter((w) => norm(e.nome).includes(w)).length;
      const lista = [...mesmo].sort((a, b) => nota(b) - nota(a)).slice(0, 3).map((e) => ({ id: e.id, por_que: 'Mesmo grupo muscular (' + (e.grupo_muscular || '') + ').' }));
      return json({ ia: false, mensagem: aviso, sugestoes: monta(lista) });
    };

    const chave = chaveIA();
    if (!chave) return semIA(foto ? 'A análise por foto ainda não está ligada. Veja opções do mesmo grupo muscular:' : 'Opções do mesmo grupo muscular:');
    const { data: n } = await admin.rpc('ia_conta_uso', { p_aluno: al.id });
    if ((n as number) > LIMITE_DIA) return semIA('Você atingiu o limite de hoje do assistente. Opções do mesmo grupo muscular:');

    const linhas = (Array.isArray(t.linhas) && t.linhas.length ? t.linhas : []).map((l: { reps?: string }) => l.reps).filter(Boolean).join(' / ') || t.series || '';
    const texto = `Exercício original: ${orig.nome} (grupo: ${orig.grupo_muscular || '?'}; equipamento: ${orig.equipamento || '?'}; séries: ${linhas}${t.metodo ? '; método: ' + t.metodo : ''}).
Motivo da troca: ${String(motivo || 'não informado').slice(0, 300)}.
${foto ? 'A foto anexada mostra o aparelho/equipamento que o aluno tem disponível agora.' : 'Sem foto.'}
Exercícios disponíveis (código | nome | grupo | equipamento):
${candidatos.map((e, i) => `E${i + 1} | ${e.nome} | ${e.grupo_muscular || '-'} | ${e.equipamento || '-'}`).join('\n')}`;

    // deno-lint-ignore no-explicit-any
    const conteudo: any[] = [];
    if (foto && typeof foto === 'string' && foto.length < 2_000_000) conteudo.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: foto.replace(/^data:image\/\w+;base64,/, '') } });
    conteudo.push({ type: 'text', text: texto });

    const ia = new Anthropic({ apiKey: chave });
    const r = await ia.messages.create({
      model: MODELO,
      max_tokens: 2000,
      system: SISTEMA,
      tools: [FERRAMENTA],
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: conteudo }],
    // deno-lint-ignore no-explicit-any
    } as any);
    // deno-lint-ignore no-explicit-any
    const uso = (r.content as any[]).find((b) => b.type === 'tool_use' && b.name === 'sugerir');
    if (!uso) return semIA('Não consegui analisar agora. Opções do mesmo grupo muscular:');
    const out = uso.input as { aparelho: string; mensagem: string; sugestoes: { id: string; por_que: string }[] };
    const validas = (out.sugestoes || []).map((s) => ({ ...s, id: porCod.get(String(s.id).trim().toUpperCase()) || s.id })).filter((s) => porId.has(s.id)).slice(0, 3);
    console.log('troca', { pedidas: (out.sugestoes || []).length, validas: validas.length });
    if (!validas.length) return semIA('Não achei uma troca boa agora. Opções do mesmo grupo muscular:');
    return json({ ia: true, aparelho: out.aparelho || '', mensagem: out.mensagem || '', sugestoes: monta(validas) });
  } catch (e) {
    return json({ erro: 'O assistente não respondeu. Tente de novo.', detalhe: String((e as Error)?.message || e).slice(0, 200) }, 500);
  }
});
