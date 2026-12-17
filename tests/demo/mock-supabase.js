// MODO DEMONSTRAÇÃO: substitui o Supabase por um banco falso guardado no navegador (localStorage).
// As consultas ao banco são simuladas. Os dados de exemplo vêm de fixtures.js.
// Zerar os dados: abra qualquer página com ?zerar-demo no endereço.
import { semente } from "./fixtures.js";

const CHAVE = "demo-db-v1";
if (new URLSearchParams(location.search).has("zerar-demo")) {
  for (const key of Object.keys(localStorage)) {
    if (/^(demo-|s12-|fa-)|:fa-/.test(key)) localStorage.removeItem(key);
  }
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith("demo-saiu-")) sessionStorage.removeItem(key);
  }
  history.replaceState(null, "", location.pathname + location.hash);
}

// chaves estrangeiras: [tabela, coluna, tabela referenciada]
const FKS = [
  ["rotinas", "aluno_id", "alunos"],
  ["rotinas", "pasta_id", "pastas"],
  ["treinos", "rotina_id", "rotinas"],
  ["treino_exercicios", "treino_id", "treinos"],
  ["treino_exercicios", "exercicio_id", "exercicios"],
  ["sessoes", "aluno_id", "alunos"],
  ["sessoes", "treino_id", "treinos"],
  ["sessoes", "rotina_id", "rotinas"],
  ["sessao_exercicios", "sessao_id", "sessoes"],
  ["sessao_exercicios", "exercicio_id", "exercicios"],
  ["avaliacoes", "aluno_id", "alunos"],
  ["resultados", "avaliacao_id", "avaliacoes"],
  ["duvidas", "aluno_id", "alunos"],
  ["links_cadastro", "rotina_modelo_id", "rotinas"],
  ["analises_video", "aluno_id", "alunos"],
  ["fotos_progresso", "aluno_id", "alunos"],
  ["treinos_extras", "aluno_id", "alunos"],
  ["arquivos_aluno", "aluno_id", "alunos"],
];
// ao apagar o pai, estas colunas viram null em vez de apagar o filho
const SET_NULL = new Set([
  "rotinas.pasta_id",
  "links_cadastro.rotina_modelo_id",
  "sessoes.treino_id",
  "sessoes.rotina_id",
  "sessao_exercicios.exercicio_id",
  "treino_exercicios.exercicio_id",
]);

const ler = () => {
  try {
    const s = localStorage.getItem(CHAVE);
    if (s) return JSON.parse(s);
  } catch {
    /* recria */
  }
  const d = semente();
  gravar(d);
  return d;
};
const gravar = (d) => {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(d));
  } catch (e) {
    console.warn("[demo] não gravou", e);
  }
};
const uuid = () =>
  crypto.randomUUID ? crypto.randomUUID() : "id-" + Math.random().toString(36).slice(2);
const hoje = () => new Date().toLocaleDateString("sv-SE");
const copia = (o) => JSON.parse(JSON.stringify(o));
const espera = () => new Promise((r) => setTimeout(r, 40 + Math.random() * 80));
const erro = (message, code) => ({ message, code: code || "DEMO", details: null, hint: null });

// ---------------- select: "id,nome,rotinas!inner(id,ativa),alunos(nome)" ----------------
function parseSel(s) {
  const out = { cols: [], emb: [] };
  const partes = [];
  let d = 0,
    cur = "";
  for (const ch of String(s || "*")) {
    if (ch === "(") d++;
    if (ch === ")") d--;
    if (ch === "," && d === 0) {
      partes.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) partes.push(cur);
  for (let p of partes) {
    p = p.trim();
    if (!p) continue;
    const k = p.indexOf("(");
    if (k < 0) {
      out.cols.push(p.includes(":") ? p.split(":")[1] : p);
      continue;
    }
    let nome = p.slice(0, k).trim();
    let alias = null;
    if (nome.includes(":")) [alias, nome] = nome.split(":");
    const inner = /!inner/.test(nome);
    nome = nome.replace(/!.*$/, "");
    out.emb.push({
      nome,
      alias: alias || nome,
      inner,
      sel: parseSel(p.slice(k + 1, p.lastIndexOf(")"))),
    });
  }
  return out;
}
function relacao(T, X) {
  let f = FKS.find(([t, , r]) => t === T && r === X);
  if (f) return { um: true, col: f[1] };
  f = FKS.find(([t, , r]) => t === X && r === T);
  if (f) return { um: false, col: f[1] };
  throw erro(`(demo) sem relação entre ${T} e ${X}`);
}
const vazio = (v) => v === null || v === undefined;
function cmp(a, b) {
  if (vazio(a) && vazio(b)) return 0;
  if (vazio(a)) return 1;
  if (vazio(b)) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" || typeof b === "boolean") return (a ? 1 : 0) - (b ? 1 : 0);
  const na = Number(a),
    nb = Number(b);
  if (a !== "" && b !== "" && !isNaN(na) && !isNaN(nb) && typeof a !== "string") return na - nb;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}
function testa(f, row) {
  const a = row?.[f.col];
  const v = f.val;
  switch (f.op) {
    case "eq":
      return !vazio(a) && String(a) === String(v);
    case "neq":
      return !vazio(a) && String(a) !== String(v);
    case "gt":
      return !vazio(a) && cmp(a, v) > 0;
    case "gte":
      return !vazio(a) && cmp(a, v) >= 0;
    case "lt":
      return !vazio(a) && cmp(a, v) < 0;
    case "lte":
      return !vazio(a) && cmp(a, v) <= 0;
    case "in":
      return !vazio(a) && v.map(String).includes(String(a));
    case "is":
      return v === null ? vazio(a) : a === v;
    case "not.is":
      return v === null ? !vazio(a) : a !== v;
    case "like":
    case "ilike": {
      const re = new RegExp(
        "^" +
          String(v)
            .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
            .replace(/%/g, ".*") +
          "$",
        f.op === "ilike" ? "i" : "",
      );
      return !vazio(a) && re.test(String(a));
    }
    default:
      return true;
  }
}
function monta(db, T, row, sel, filtrosEmb) {
  const o = {};
  if (sel.cols.includes("*")) Object.assign(o, copia(row));
  for (const c of sel.cols) if (c !== "*") o[c] = vazio(row[c]) ? null : copia(row[c]);
  for (const e of sel.emb) {
    const r = relacao(T, e.nome);
    const fs = filtrosEmb.filter((f) => f.path === e.alias).map((f) => ({ ...f, col: f.sub }));
    let filhos = (db[e.nome] || []).filter(
      (x) => (r.um ? x.id === row[r.col] : x[r.col] === row.id) && fs.every((f) => testa(f, x)),
    );
    const montados = filhos.map((x) => monta(db, e.nome, x, e.sel, [])).filter(Boolean);
    if (r.um) o[e.alias] = montados[0] ?? null;
    else o[e.alias] = montados;
    if (e.inner && (r.um ? !montados[0] : !montados.length)) return null;
  }
  return o;
}

const PADROES = {
  alunos: () => ({
    ativo: true,
    ranking: true,
    token: uuid().slice(0, 12),
    testes_video: false,
    user_id: null,
  }),
  rotinas: () => ({
    ativa: true,
    tipo: "musculacao",
    modo: "sequencia",
    excluida_em: null,
    pasta_id: null,
    aluno_id: null,
  }),
  treinos: () => ({ dias: [] }),
  treino_exercicios: () => ({ combinado: false, alternativos: [], linhas: null }),
  sessoes: () => ({
    data: hoje(),
    concluida_em: new Date().toISOString(),
    resolvido: false,
    bonus_cargas: 0,
    bonus_recordes: 0,
    recordes: 0,
  }),
  avaliacoes: () => ({ status: "em_andamento", criada_em: new Date().toISOString(), fotos: [] }),
  duvidas: () => ({ resolvido: false, dor: false }),
  exercicios: () => ({ favorito: false }),
  presets: () => ({ padrao: false }),
  links_cadastro: () => ({ ativo: true, codigo: uuid().slice(0, 8) }),
  analises_video: () => ({ visto: false }),
};

class Consulta {
  constructor(tabela) {
    this.t = tabela;
    this.op = "select";
    this.f = [];
    this.ord = [];
    this.lim = null;
    this.um = null;
    this.sel = null;
    this.dados = null;
    this.ret = false;
  }
  select(s = "*") {
    if (this.op === "select") this.sel = s;
    else {
      this.ret = true;
      this.sel = s;
    }
    return this;
  }
  insert(d) {
    this.op = "insert";
    this.dados = d;
    return this;
  }
  upsert(d) {
    this.op = "insert";
    this.dados = d;
    return this;
  }
  update(d) {
    this.op = "update";
    this.dados = d;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  _f(col, op, val) {
    const i = col.indexOf(".");
    this.f.push(
      i > 0 ? { path: col.slice(0, i), sub: col.slice(i + 1), op, val } : { col, op, val },
    );
    return this;
  }
  eq(c, v) {
    return this._f(c, "eq", v);
  }
  neq(c, v) {
    return this._f(c, "neq", v);
  }
  gt(c, v) {
    return this._f(c, "gt", v);
  }
  gte(c, v) {
    return this._f(c, "gte", v);
  }
  lt(c, v) {
    return this._f(c, "lt", v);
  }
  lte(c, v) {
    return this._f(c, "lte", v);
  }
  in(c, v) {
    return this._f(c, "in", v);
  }
  is(c, v) {
    return this._f(c, "is", v);
  }
  like(c, v) {
    return this._f(c, "like", v);
  }
  ilike(c, v) {
    return this._f(c, "ilike", v);
  }
  not(c, op, v) {
    return this._f(c, "not." + op, v);
  }
  filter(c, op, v) {
    return this._f(c, op, v);
  }
  match(o) {
    Object.entries(o).forEach(([c, v]) => this.eq(c, v));
    return this;
  }
  order(c, o = {}) {
    this.ord.push({ c, asc: o.ascending !== false, nf: o.nullsFirst });
    return this;
  }
  limit(n) {
    this.lim = n;
    return this;
  }
  range(a, b) {
    this.ini = a;
    this.lim = b - a + 1;
    return this;
  }
  single() {
    this.um = "single";
    return this;
  }
  maybeSingle() {
    this.um = "maybe";
    return this;
  }
  then(ok, falha) {
    return this._roda().then(ok, falha);
  }
  async _roda() {
    await espera();
    try {
      return this._exec();
    } catch (e) {
      console.warn("[demo]", e);
      return { data: null, error: e.message ? e : erro(String(e)) };
    }
  }
  _exec() {
    const db = ler();
    const T = this.t;
    db[T] ||= [];
    const simples = this.f.filter((f) => !f.path),
      emb = this.f.filter((f) => f.path);
    const casa = (r) => simples.every((f) => testa(f, r));
    let linhas;
    if (this.op === "insert") {
      const lista = (Array.isArray(this.dados) ? this.dados : [this.dados]).map((d) => ({
        id: uuid(),
        criado_em: new Date().toISOString(),
        ...(PADROES[T]?.() || {}),
        ...copia(d),
      }));
      if (T === "sessoes")
        lista.forEach((s) => {
          if (s.conta === undefined) s.conta = (s.feitos || 0) * 2 >= (s.total_exercicios || 1);
        });
      db[T].push(...lista);
      gravar(db);
      if (!this.ret) return { data: null, error: null };
      linhas = lista;
    } else if (this.op === "update") {
      linhas = db[T].filter(casa);
      linhas.forEach((r) => Object.assign(r, copia(this.dados)));
      gravar(db);
      if (!this.ret) return { data: null, error: null };
    } else if (this.op === "delete") {
      const fora = db[T].filter(casa);
      apaga(
        db,
        T,
        fora.map((r) => r.id),
      );
      gravar(db);
      return { data: this.ret ? fora : null, error: null };
    } else linhas = db[T].filter(casa);

    const sel = parseSel(this.sel || "*");
    let out = linhas.map((r) => ({ r, m: monta(db, T, r, sel, emb) })).filter((x) => x.m);
    if (this.ord.length) {
      out.sort((x, y) => {
        for (const o of this.ord) {
          const a = x.r[o.c],
            b = y.r[o.c];
          if (vazio(a) !== vazio(b)) {
            const nf = o.nf ?? !o.asc;
            return vazio(a) ? (nf ? -1 : 1) : nf ? 1 : -1;
          }
          const c = cmp(a, b);
          if (c) return o.asc ? c : -c;
        }
        return 0;
      });
    }
    out = out.map((x) => x.m);
    if (this.ini) out = out.slice(this.ini);
    if (this.lim != null) out = out.slice(0, this.lim);
    if (this.um) {
      if (out.length === 1) return { data: out[0], error: null };
      if (!out.length && this.um === "maybe") return { data: null, error: null };
      return {
        data: null,
        error: erro("JSON object requested, multiple (or no) rows returned", "PGRST116"),
      };
    }
    return { data: out, error: null };
  }
}
function apaga(db, T, ids) {
  if (!ids.length) return;
  const set = new Set(ids);
  db[T] = (db[T] || []).filter((r) => !set.has(r.id));
  for (const [t, c, r] of FKS) {
    if (r !== T) continue;
    if (SET_NULL.has(t + "." + c))
      (db[t] || []).forEach((x) => {
        if (set.has(x[c])) x[c] = null;
      });
    else
      apaga(
        db,
        t,
        (db[t] || []).filter((x) => set.has(x[c])).map((x) => x.id),
      );
  }
}

// ---------------- login falso ----------------
const PAPEL =
  location.pathname.includes("/treinos/aluno") || location.pathname.includes("/treinos/cadastro")
    ? "aluno"
    : "professor";
const USUARIOS = {
  professor: {
    id: "u-prof",
    email: "professor.demo@example.invalid",
    user_metadata: { nome: "Donaldo" },
  },
  aluno: { id: "u-aluno", email: "lucas.demo@example.invalid", user_metadata: {} },
};
const CH_SAIU = "demo-saiu-" + PAPEL;
const sessao = () =>
  sessionStorage.getItem(CH_SAIU) ? null : { access_token: "demo", user: USUARIOS[PAPEL] };
const ouvintes = [];
const avisa = (ev) => ouvintes.forEach((cb) => setTimeout(() => cb(ev, sessao()), 0));
const auth = {
  async getSession() {
    await espera();
    return { data: { session: sessao() }, error: null };
  },
  async getUser() {
    await espera();
    return { data: { user: sessao()?.user || null }, error: null };
  },
  onAuthStateChange(cb) {
    ouvintes.push(cb);
    setTimeout(() => cb("INITIAL_SESSION", sessao()), 0);
    return {
      data: {
        subscription: {
          unsubscribe() {
            ouvintes.splice(ouvintes.indexOf(cb), 1);
          },
        },
      },
    };
  },
  async signInWithPassword() {
    await espera();
    sessionStorage.removeItem(CH_SAIU);
    avisa("SIGNED_IN");
    return { data: { session: sessao(), user: sessao().user }, error: null };
  },
  async signUp(o) {
    return auth.signInWithPassword(o);
  },
  async signOut() {
    sessionStorage.setItem(CH_SAIU, "1");
    avisa("SIGNED_OUT");
    return { error: null };
  },
  async updateUser() {
    await espera();
    return { data: { user: sessao()?.user }, error: null };
  },
  async verifyOtp() {
    await espera();
    sessionStorage.removeItem(CH_SAIU);
    return { data: { session: sessao() }, error: null };
  },
};

// ---------------- arquivos (fotos, vídeos, PDFs) ----------------
const memoria = new Map();
function figura(rotulo, cor = "#1a73e8") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="#e8eef7"/><circle cx="150" cy="95" r="42" fill="${cor}" opacity=".55"/><rect x="95" y="145" width="110" height="150" rx="40" fill="${cor}" opacity=".55"/><rect x="105" y="290" width="35" height="95" rx="16" fill="${cor}" opacity=".55"/><rect x="160" y="290" width="35" height="95" rx="16" fill="${cor}" opacity=".55"/><text x="150" y="30" font-family="sans-serif" font-size="18" text-anchor="middle" fill="#334">${rotulo}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
function urlDe(bucket, caminho) {
  const k = bucket + "/" + caminho;
  if (memoria.has(k)) return memoria.get(k);
  const salvo = localStorage.getItem("demo-arq:" + k);
  if (salvo) return salvo;
  if (/\.pdf$/i.test(caminho))
    return "data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PmVuZG9iagoyIDAgb2JqCjw8L1R5cGUvUGFnZXMvS2lkc1szIDAgUl0vQ291bnQgMT4+ZW5kb2JqCjMgMCBvYmoKPDwvVHlwZS9QYWdlL1BhcmVudCAyIDAgUi9NZWRpYUJveFswIDAgMzAwIDIwMF0+PmVuZG9iagp0cmFpbGVyCjw8L1Jvb3QgMSAwIFI+PgolJUVPRg==";
  const pose = /frente|lado|costas/.exec(caminho)?.[0];
  return figura(
    pose ? "Foto (exemplo): " + pose : "Imagem de exemplo",
    pose === "lado" ? "#2fa36b" : pose === "costas" ? "#d9822b" : "#1a73e8",
  );
}
const storage = {
  from(bucket) {
    return {
      async upload(caminho, arquivo) {
        await espera();
        const url = URL.createObjectURL(arquivo);
        memoria.set(bucket + "/" + caminho, url);
        if (arquivo.size < 400000) {
          const fr = new FileReader();
          fr.onload = () => {
            try {
              localStorage.setItem("demo-arq:" + bucket + "/" + caminho, fr.result);
            } catch {
              /* cheio: fica só nesta aba */
            }
          };
          fr.readAsDataURL(arquivo);
        }
        return { data: { path: caminho }, error: null };
      },
      async createSignedUrls(caminhos) {
        await espera();
        return {
          data: caminhos.map((p) => ({ path: p, signedUrl: urlDe(bucket, p), error: null })),
          error: null,
        };
      },
      async createSignedUrl(p) {
        await espera();
        return { data: { signedUrl: urlDe(bucket, p) }, error: null };
      },
      getPublicUrl(p) {
        return { data: { publicUrl: urlDe(bucket, p) } };
      },
      async remove(ps) {
        await espera();
        ps.forEach((p) => {
          memoria.delete(bucket + "/" + p);
          localStorage.removeItem("demo-arq:" + bucket + "/" + p);
        });
        return { data: [], error: null };
      },
    };
  },
};

// ---------------- funções do servidor (IA, convites) ----------------
async function invoke(nome, { body } = {}) {
  await new Promise((r) => setTimeout(r, 700));
  const db = ler();
  if (nome === "assistente") {
    if (body?.acao === "duvida") {
      const dor = /dor|doi|dói|machuc|lesão|lesao/i.test(body.pergunta || "");
      return {
        data: {
          dor,
          resposta: dor
            ? "MODO DEMONSTRAÇÃO. Aqui a IA orientaria com base na metodologia do Donaldo e avisaria o personal sobre a dor. Pare o exercício que causa dor e fale com o seu personal antes do próximo treino."
            : "MODO DEMONSTRAÇÃO. Aqui a IA responderia com base na metodologia do Donaldo. Exemplo: se não der para treinar todos os dias, siga a sequência dos treinos (1 → 2 → 3) nos dias que tiver, sem pular nenhum.",
        },
        error: null,
      };
    }
    if (body?.acao === "viagem") {
      const tes = db.treino_exercicios
        .filter((x) => x.treino_id === body.treino_id)
        .sort((a, b) => a.ordem - b.ordem);
      return {
        data: {
          mensagem:
            "MODO DEMONSTRAÇÃO. Aqui a IA adaptaria o treino ao local e ao tempo que você tem.",
          exercicios: tes.map((te, i) => ({
            te_id: te.id,
            acao: i === tes.length - 1 && tes.length > 3 ? "tirar" : "manter",
            linhas: te.linhas || [{ reps: "12" }],
            por_que: i === tes.length - 1 && tes.length > 3 ? "para caber no tempo" : "",
          })),
        },
        error: null,
      };
    }
    const te = db.treino_exercicios.find((x) => x.id === body?.te_id);
    const orig = db.exercicios.find((e) => e.id === te?.exercicio_id);
    const sug = db.exercicios
      .filter((e) => e.id !== orig?.id && e.grupo_muscular === orig?.grupo_muscular)
      .slice(0, 3);
    return {
      data: {
        aparelho: body?.foto
          ? "Foto recebida (no modo demonstração a IA não analisa a imagem)."
          : null,
        mensagem: "MODO DEMONSTRAÇÃO: sugestões do mesmo grupo muscular.",
        sugestoes: sug.map((e) => ({
          id: e.id,
          nome: e.nome,
          video_url: e.video_url,
          instrucoes: e.instrucoes,
          por_que: "Trabalha o mesmo músculo (" + (e.grupo_muscular || "") + ").",
        })),
      },
      error: null,
    };
  }
  if (nome === "convida-aluno")
    return {
      data:
        body?.modo === "link" ? { link: location.origin + "/treinos/aluno.html" } : { ok: true },
      error: null,
    };
  if (nome === "acesso-aluno") return { data: { ok: true, valido: true }, error: null };
  return { data: null, error: erro("(demo) função " + nome + " não existe") };
}

// ---------------- RPCs ----------------
const meuAluno = (db) => db.alunos.find((a) => a.user_id === "u-aluno");
const PONTOS = [0, 20, 35, 50, 70, 85, 100];
const faixaDe = (a) => {
  const meses = a.inicio_treino
    ? (Date.now() - new Date(a.inicio_treino + "T12:00")) / (30.4 * 864e5)
    : 0;
  if (a.nivel_inicial === "avancado") return "preta";
  if (a.nivel_inicial === "intermediario") return meses >= 6 ? "preta" : "roxa";
  return meses >= 12 ? "preta" : meses >= 6 ? "roxa" : "branca";
};
const semanaDe = (d) => {
  const x = new Date(d + "T12:00");
  const w = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - w);
  return x.toLocaleDateString("sv-SE");
};
function ranking(db, ini, fim, valor) {
  const eu = meuAluno(db)?.id;
  const linhas = db.alunos
    .filter((a) => a.ativo !== false && a.ranking !== false)
    .map((a) => {
      const ss = db.sessoes.filter(
        (s) => s.aluno_id === a.id && s.conta && s.data >= ini && s.data <= fim,
      );
      return { a, ss, ...valor(a, ss) };
    })
    .filter((x) => x.ss.length);
  linhas.sort((x, y) => y.ord - x.ord);
  return linhas.map((x, i) => ({
    pos: i + 1,
    nome: x.a.nome.split(" ")[0] + " " + (x.a.nome.split(" ")[1]?.[0] || "") + ".",
    eu: x.a.id === eu,
    faixa: faixaDe(x.a),
    ...x.extra,
  }));
}
function pontosDe(ss) {
  const sem = {};
  ss.forEach((s) => {
    (sem[semanaDe(s.data)] ||= new Set()).add(s.data);
  });
  return (
    Object.values(sem).reduce((t, d) => t + PONTOS[Math.min(d.size, 6)], 0) +
    ss.reduce((t, s) => t + (s.bonus_cargas || 0) + (s.bonus_recordes || 0), 0)
  );
}
function copiaRotina(db, rid, alunoId) {
  const r = db.rotinas.find((x) => x.id === rid);
  if (!r) throw erro("rotina não encontrada");
  const nr = {
    ...copia(r),
    id: uuid(),
    aluno_id: alunoId,
    criado_em: new Date().toISOString(),
    ativa: true,
    excluida_em: null,
    pasta_id: alunoId ? null : r.pasta_id,
    inicio: alunoId ? hoje() : r.inicio,
  };
  db.rotinas.push(nr);
  db.treinos
    .filter((t) => t.rotina_id === rid)
    .forEach((t) => copiaTreino(db, t.id, nr.id, t.nome));
  return nr.id;
}
function copiaTreino(db, tid, rotinaId, nome) {
  const t = db.treinos.find((x) => x.id === tid);
  if (!t) throw erro("treino não encontrado");
  const ordem =
    t.rotina_id === rotinaId
      ? Math.max(...db.treinos.filter((x) => x.rotina_id === rotinaId).map((x) => x.ordem)) + 1
      : t.ordem;
  const nt = {
    ...copia(t),
    id: uuid(),
    rotina_id: rotinaId,
    nome: nome || t.nome,
    ordem,
    criado_em: new Date().toISOString(),
  };
  db.treinos.push(nt);
  db.treino_exercicios
    .filter((x) => x.treino_id === tid)
    .forEach((x) => db.treino_exercicios.push({ ...copia(x), id: uuid(), treino_id: nt.id }));
  return nt.id;
}
function porToken(db, token) {
  const a = db.alunos.find((x) => x.token === token && x.ativo !== false);
  if (!a) return null;
  const avs = db.avaliacoes
    .filter((v) => v.aluno_id === a.id)
    .sort((x, y) => x.numero - y.numero)
    .map((v) => ({
      ...copia(v),
      resultados: db.resultados.filter((r) => r.avaliacao_id === v.id),
    }));
  return {
    id: a.id,
    nome: a.nome,
    sexo: a.sexo,
    data_nascimento: a.data_nascimento,
    altura_cm: a.altura_cm,
    whatsapp: a.whatsapp,
    avaliacoes: avs,
  };
}
const RPC = {
  vincula_aluno: (db) => {
    const a = meuAluno(db);
    return a ? { ...copia(a), email: a.email, testes: !!a.testes_video } : null;
  },
  aluno_por_token: (db, p) => porToken(db, p.p_token),
  inicia_avaliacao: (db, p) => {
    const a = db.alunos.find((x) => x.token === p.p_token);
    if (!a) throw erro("link inválido");
    const aberta = db.avaliacoes.find((v) => v.aluno_id === a.id && v.status === "em_andamento");
    if (aberta) return aberta.id;
    const n =
      Math.max(0, ...db.avaliacoes.filter((v) => v.aluno_id === a.id).map((v) => v.numero)) + 1;
    const v = {
      id: uuid(),
      aluno_id: a.id,
      numero: n,
      status: "em_andamento",
      criada_em: new Date().toISOString(),
      fotos: [],
    };
    db.avaliacoes.push(v);
    return v.id;
  },
  salva_resultado: (db, p) => {
    db.resultados = db.resultados.filter(
      (r) => !(r.avaliacao_id === p.p_avaliacao && r.teste === p.p_teste),
    );
    db.resultados.push({
      id: uuid(),
      avaliacao_id: p.p_avaliacao,
      teste: p.p_teste,
      lado: p.p_lado,
      nota: p.p_nota,
      medidas: p.p_medidas,
      achados: p.p_achados,
    });
  },
  salva_anamnese: (db, p) => {
    const v = db.avaliacoes.find((x) => x.id === p.p_avaliacao);
    if (v) v.anamnese = p.p_dados;
  },
  salva_aerobico: (db, p) => {
    const v = db.avaliacoes.find((x) => x.id === p.p_avaliacao);
    if (v) v.aerobico = p.p_dados;
  },
  conclui_avaliacao: (db, p) => {
    const v = db.avaliacoes.find((x) => x.id === p.p_avaliacao);
    if (!v) return;
    v.status = "concluida";
    v.concluida_em = new Date().toISOString();
    const r = new Date();
    r.setDate(r.getDate() + 60);
    v.reavaliar_em = r.toLocaleDateString("sv-SE");
  },
  registra_foto: (db, p) => {
    const v = db.avaliacoes.find((x) => x.id === p.p_avaliacao);
    if (v) (v.fotos ||= []).push(p.p_caminho);
  },
  copia_rotina: (db, p) => copiaRotina(db, p.p_rotina, p.p_aluno),
  copia_treino: (db, p) => copiaTreino(db, p.p_origem, p.p_rotina, p.p_nome),
  marca_resolvido: (db, p) => {
    (db[p.p_tabela] || []).forEach((x) => {
      if (p.p_ids.includes(x.id)) x.resolvido = p.p_valor;
    });
  },
  marca_extra: (db, p) => {
    const x = db.treinos_extras.find((e) => e.id === p.p_id);
    if (x) x.feito_em = p.p_feito ? new Date().toISOString() : null;
  },
  define_ranking: (db, p) => {
    const a = meuAluno(db);
    if (a) a.ranking = p.p_visivel;
  },
  registra_bonus: (db, p) => {
    const s = db.sessoes.find((x) => x.id === p.p_sessao);
    if (!s) return {};
    const ses = db.sessao_exercicios.filter((x) => x.sessao_id === s.id);
    const cheio =
      ses.length && ses.every((x) => (x.series || []).every((y) => !y.feita || y.carga != null));
    s.bonus_cargas =
      cheio &&
      !db.sessoes.some(
        (x) => x.id !== s.id && x.aluno_id === s.aluno_id && x.data === s.data && x.bonus_cargas,
      )
        ? 10
        : 0;
    s.recordes = 0;
    s.bonus_recordes = 0;
    return { bonus_cargas: s.bonus_cargas, bonus_recordes: 0, recordes: 0 };
  },
  minha_evolucao: (db) => {
    const a = meuAluno(db);
    if (!a) return [];
    const h = hoje(),
      ini = h.slice(0, 8) + "01";
    const ant = new Date(h + "T12:00");
    ant.setMonth(ant.getMonth() - 1);
    const fimAnt = ant.toLocaleDateString("sv-SE"),
      iniAnt = fimAnt.slice(0, 8) + "01";
    const soma = (de, ate) => {
      const ss = db.sessoes.filter((s) => s.aluno_id === a.id && s.data >= de && s.data <= ate);
      return [ss.reduce((t, s) => t + (+s.volume_kg || 0), 0), new Set(ss.map((s) => s.data)).size];
    };
    const [va, da] = soma(ini, h),
      [vb, dbb] = soma(iniAnt, fimAnt);
    return [
      {
        vol_atual: va,
        vol_ant: vb,
        dias_atual: da,
        dias_ant: dbb,
        pct: vb ? Math.round((va / vb - 1) * 100) : null,
        faixa: faixaDe(a),
      },
    ];
  },
  ranking_pontos: (db, p) =>
    ranking(db, p.p_inicio, p.p_fim, (a, ss) => {
      const pts = pontosDe(ss);
      return { ord: pts, extra: { pontos: pts, dias: new Set(ss.map((s) => s.data)).size } };
    }),
  ranking_volume: (db, p) =>
    ranking(db, p.p_inicio, p.p_fim, (a, ss) => {
      const m = ss.reduce((x, s) => (+s.volume_kg > +x.volume_kg ? s : x), ss[0]);
      return {
        ord: +m.volume_kg,
        extra: { volume_kg: m.volume_kg, treino: m.treino_nome, data: m.data },
      };
    }),
  ranking_recordes: (db, p) =>
    ranking(db, p.p_inicio, p.p_fim, (a, ss) => {
      const n = ss.reduce((t, s) => t + (s.recordes || 0), 0);
      return {
        ord: n,
        extra: { recordes: n, ultimo: ss.find((s) => s.recordes)?.treino_nome || "" },
      };
    })
      .filter((x) => x.recordes > 0)
      .map((x, i) => ({ ...x, pos: i + 1 })),
  ranking_geral: (db, p) =>
    ranking(db, p.p_ano + "-01-01", p.p_ano + "-12-31", (a, ss) => {
      const pts = pontosDe(ss);
      return {
        ord: pts,
        extra: {
          pontos: pts,
          dias: new Set(ss.map((s) => s.data)).size,
          titulos: 0,
          evolucao: Math.round(Math.random() * 30 - 8),
        },
      };
    }),
  link_info: (db, p) => {
    const l = db.links_cadastro.find((x) => x.codigo === p.p_codigo);
    return l ? { ...copia(l), aberto: l.ativo } : null;
  },
  cadastro_publico: (db, p) => {
    const l = db.links_cadastro.find((x) => x.codigo === p.p_codigo);
    if (!l) throw erro("link inválido");
    const a = {
      id: uuid(),
      nome: p.p_nome,
      whatsapp: p.p_whatsapp,
      email: p.p_email,
      sexo: p.p_sexo,
      data_nascimento: p.p_nascimento,
      ativo: true,
      ranking: true,
      token: uuid().slice(0, 12),
      origem_link: l.id,
      novo_pelo_link: true,
      criado_em: new Date().toISOString(),
    };
    db.alunos.push(a);
    if (l.rotina_modelo_id) copiaRotina(db, l.rotina_modelo_id, a.id);
    return { ok: true, aluno_id: a.id };
  },
};
async function rpc(nome, p = {}) {
  await espera();
  const db = ler();
  if (!RPC[nome]) return { data: null, error: erro("(demo) RPC " + nome + " não existe") };
  try {
    const data = RPC[nome](db, p);
    gravar(db);
    return { data: data === undefined ? null : data, error: null };
  } catch (e) {
    return { data: null, error: e.message ? e : erro(String(e)) };
  }
}

// ---------------- faixa avisando que é demonstração ----------------
if (!document.getElementById("demo-faixa")) {
  const poe = () => {
    const d = document.createElement("div");
    d.id = "demo-faixa";
    d.innerHTML =
      'Demo local <a href="/treinos/aluno.html">Aluno</a><a href="/treinos/">Personal</a><a href="/_demo/">Todas as telas</a>';
    d.style.cssText =
      "background:#ffd775;color:#222;font:600 12px/1.6 system-ui,sans-serif;text-align:center;padding:4px 6px";
    document.body.prepend(d);
  };
  document.body ? poe() : addEventListener("DOMContentLoaded", poe);
}

export function createClient() {
  return { from: (t) => new Consulta(t), rpc, auth, storage, functions: { invoke } };
}
