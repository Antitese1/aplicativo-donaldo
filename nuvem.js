// Ligação do app do aluno com o Supabase (link individual ?a=<token>)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
const q = new URLSearchParams(location.search);
export const token = q.get('a') || null;
let avaliacaoId = null;

export async function carrega() {
  if (!token) return null;
  const { data, error } = await sb.rpc('aluno_por_token', { p_token: token });
  if (error) throw error;
  return data; // null = link inválido
}

// Guarda a promessa em andamento: várias chamadas ao mesmo tempo criam só UMA avaliação.
let criando = null;
export async function garanteAvaliacao() {
  if (!token) return null;
  if (avaliacaoId) return avaliacaoId;
  criando ??= (async () => {
    const { data, error } = await sb.rpc('inicia_avaliacao', { p_token: token });
    if (error) throw new Error(error.message);
    avaliacaoId = data;
    return data;
  })().finally(() => { criando = null; });
  return criando;
}
export const defineAvaliacao = (id) => { avaliacaoId = id; };

async function chama(fn, args) {
  if (!token) return;
  const id = await garanteAvaliacao();
  const { error } = await sb.rpc(fn, { p_token: token, p_avaliacao: id, ...args });
  if (error) throw new Error(error.message);
}

export const salvaResultado = (teste, nota, medidas, achados) =>
  chama('salva_resultado', { p_teste: teste, p_lado: null, p_nota: nota, p_medidas: medidas || {}, p_achados: achados || [] });
export const salvaAnamnese = (dados) => chama('salva_anamnese', { p_dados: dados });
export const salvaAerobico = (dados) => chama('salva_aerobico', { p_dados: dados });
export const conclui = () => chama('conclui_avaliacao', {});

export async function enviaFotos(arquivos) {
  if (!token) return 0;
  const id = await garanteAvaliacao();
  let n = 0;
  for (const f of arquivos) {
    const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const caminho = `${token}/${id}/${Date.now()}-${n}.${ext}`;
    const { error } = await sb.storage.from('fotos').upload(caminho, f, { contentType: f.type || 'image/jpeg', upsert: false });
    if (error) throw new Error(error.message);
    const r = await sb.rpc('registra_foto', { p_token: token, p_avaliacao: id, p_caminho: caminho });
    if (r.error) throw new Error(r.error.message);
    n++;
  }
  return n;
}
