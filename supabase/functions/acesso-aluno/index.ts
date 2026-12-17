// Troca o código do link de acesso (vale 7 dias, gerado pelo personal em convida-aluno)
// pelo código de uso único do Supabase, na hora em que o aluno salva a senha.
// Chamada pelo aluno ainda sem login: a segurança é o código aleatório + validade + uso único.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const DESTINO = new URL("/treinos/aluno.html", Deno.env.get("APP_ORIGIN")!).href;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const { codigo, so_checa } = await req.json();
    if (typeof codigo !== 'string' || codigo.length < 20) return json({ erro: 'invalido' }, 400);
    const { data: c } = await admin.from('convites_acesso').select('codigo,aluno_id,expira_em,usado_em,alunos(nome,email,user_id)').eq('codigo', codigo).maybeSingle();
    if (!c || c.usado_em || new Date(c.expira_em) < new Date()) return json({ erro: 'expirado' }, 410);
    const a = c.alunos as unknown as { nome: string; email: string; user_id: string | null };
    if (!a?.email) return json({ erro: 'sem_email' }, 400);
    const email = String(a.email).trim().toLowerCase();

    // abrir o link só pergunta se ele vale (a prévia do WhatsApp não gasta nada)
    if (so_checa) {
      const { data: u } = await admin.rpc('email_tem_conta', { p_email: email });
      return json({ ok: true, nome: a.nome, email, tipo: u ? 'recovery' : 'invite' });
    }

    let g = await admin.auth.admin.generateLink({ type: 'invite', email, options: { redirectTo: DESTINO, data: { nome: a.nome } } });
    if (g.error && /already|registered|exists/i.test(g.error.message)) g = await admin.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: DESTINO } });
    if (g.error) return json({ erro: g.error.message }, 400);
    await admin.from('convites_acesso').update({ usado_em: new Date().toISOString() }).eq('codigo', codigo);
    if (!a.user_id && g.data.user?.id) await admin.from('alunos').update({ user_id: g.data.user.id }).eq('id', c.aluno_id);
    const tipo = g.data.properties?.verification_type === 'invite' ? 'invite' : 'recovery';
    return json({ ok: true, th: g.data.properties?.hashed_token, tipo });
  } catch (e) {
    return json({ erro: String((e as Error)?.message || e) }, 500);
  }
});
