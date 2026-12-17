// Envia o convite por e-mail para o aluno criar a senha do app.
// Só o personal dono do aluno pode chamar. A chave de serviço vem do ambiente do Supabase (nunca do código).
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const ORIGEM = new URL(Deno.env.get("APP_ORIGIN")!).origin;
const DESTINO_PADRAO = ORIGEM + '/treinos/aluno.html';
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
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: quem } = await admin.auth.getUser(jwt);
    if (!quem?.user) return json({ erro: 'Faça login de novo.' }, 401);

    const { aluno_id, destino, modo } = await req.json();
    const { data: a } = await admin.from('alunos').select('id,nome,email,user_id,treinador_id').eq('id', aluno_id).maybeSingle();
    if (!a || a.treinador_id !== quem.user.id) return json({ erro: 'Aluno não encontrado.' }, 404);
    if (!a.email) return json({ erro: 'Cadastre o e-mail do aluno antes de enviar o convite.' }, 400);
    const email = String(a.email).trim().toLowerCase();
    const redirectTo = typeof destino === 'string' && destino.startsWith(ORIGEM + '/') ? destino : DESTINO_PADRAO;

    // modo 'link': gera o link de acesso sem mandar e-mail (o personal envia pelo WhatsApp)
    if (modo === 'link') {
      // link próprio do app: vale 7 dias e uma vez só. O código do Supabase (que vale 1 h)
      // só é gerado pela função acesso-aluno quando o aluno salva a senha.
      const b = new Uint8Array(24); crypto.getRandomValues(b);
      const codigo = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      await admin.from('convites_acesso').delete().eq('aluno_id', a.id).is('usado_em', null); // link novo cancela os anteriores
      const { error: e1 } = await admin.from('convites_acesso').insert({ codigo, aluno_id: a.id });
      if (e1) return json({ erro: e1.message }, 400);
      await admin.from('alunos').update({ convidado_em: new Date().toISOString() }).eq('id', a.id);
      return json({ ok: true, link: redirectTo + '#c=' + codigo, dias: 7 });
    }

    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo, data: { nome: a.nome } });
    if (error) {
      // já tem conta (convite anterior aceito ou outro cadastro): manda link para criar/trocar a senha
      if (/already|registered|exists/i.test(error.message)) {
        const r = await admin.auth.resetPasswordForEmail(email, { redirectTo });
        if (r.error) return json({ erro: r.error.message }, 400);
        await admin.from('alunos').update({ convidado_em: new Date().toISOString() }).eq('id', a.id);
        return json({ ok: true, existente: true });
      }
      return json({ erro: error.message }, 400);
    }
    await admin.from('alunos').update({ user_id: data.user?.id ?? null, convidado_em: new Date().toISOString() }).eq('id', a.id);
    return json({ ok: true });
  } catch (e) {
    return json({ erro: String((e as Error)?.message || e) }, 500);
  }
});
