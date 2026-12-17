// Dados fictícios do modo demonstração. Datas relativas a hoje, para o sistema parecer "vivo".
// Professor: Donaldo (demo). Aluno logado no app do aluno: Lucas Andrade.

export function semente() {
  let s = 42;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  let n = 0;
  const id = (p) => `${p}-${(++n).toString(36).padStart(4, "0")}`;
  const H = new Date();
  H.setHours(12, 0, 0, 0);
  const dia = (d) => {
    const x = new Date(H);
    x.setDate(x.getDate() + d);
    return x.toLocaleDateString("sv-SE");
  };
  const quando = (d, h = 7) => {
    const x = new Date(H);
    x.setDate(x.getDate() + d);
    x.setHours(h, Math.floor(rnd() * 59), 0, 0);
    return x.toISOString();
  };

  const db = {
    pastas: [],
    exercicios: [],
    presets: [],
    rotinas: [],
    treinos: [],
    treino_exercicios: [],
    alunos: [],
    sessoes: [],
    sessao_exercicios: [],
    avaliacoes: [],
    resultados: [],
    duvidas: [],
    links_cadastro: [],
    analises_video: [],
    fotos_progresso: [],
    treinos_extras: [],
    arquivos_aluno: [],
  };

  // ---------------- biblioteca de exercícios ----------------
  const EX = [
    ["Agachamento livre com barra", "Pernas", "Barra"],
    ["Leg press 45°", "Pernas", "Máquina"],
    ["Cadeira extensora", "Pernas", "Máquina"],
    ["Agachamento búlgaro", "Pernas", "Halteres"],
    ["Mesa flexora", "Posteriores", "Máquina"],
    ["Stiff com barra", "Posteriores", "Barra"],
    ["Levantamento terra", "Posteriores", "Barra"],
    ["Elevação pélvica", "Glúteos", "Barra"],
    ["Abdução de quadril na máquina", "Glúteos", "Máquina"],
    ["Panturrilha em pé", "Panturrilhas", "Máquina"],
    ["Supino reto com barra", "Peito", "Barra"],
    ["Supino inclinado com halteres", "Peito", "Halteres"],
    ["Crucifixo na máquina", "Peito", "Máquina"],
    ["Crossover na polia", "Peito", "Polia"],
    ["Puxador frontal", "Costas", "Polia"],
    ["Remada curvada com barra", "Costas", "Barra"],
    ["Remada baixa no cabo", "Costas", "Polia"],
    ["Remada unilateral com halter (serrote)", "Costas", "Halteres"],
    ["Desenvolvimento com halteres", "Ombros", "Halteres"],
    ["Elevação lateral", "Ombros", "Halteres"],
    ["Crucifixo inverso", "Ombros", "Máquina"],
    ["Rosca direta com barra", "Bíceps", "Barra"],
    ["Rosca Scott", "Bíceps", "Máquina"],
    ["Rosca martelo", "Bíceps", "Halteres"],
    ["Tríceps pulley com barra", "Tríceps", "Polia"],
    ["Tríceps testa", "Tríceps", "Barra"],
    ["Tríceps francês com halter", "Tríceps", "Halteres"],
    ["Abdominal supra no solo", "Abdômen", "Peso do corpo", "Funcional"],
    ["Prancha", "Abdômen", "Peso do corpo", "Funcional"],
    ["Encolhimento com halteres", "Trapézio", "Halteres"],
    ["Alongamento de posterior", "Posteriores", "Peso do corpo", "Alongamento"],
    ["Esteira", "Aeróbico", "Esteira", "Aeróbico"],
    ["Bicicleta ergométrica", "Aeróbico", "Bicicleta", "Aeróbico"],
  ];
  const ex = {};
  EX.forEach(([nome, grupo, equip, cat], i) => {
    const e = {
      id: id("ex"),
      nome,
      grupo_muscular: grupo,
      equipamento: equip,
      categoria: cat || "Musculação",
      video_url: null,
      favorito: i % 7 === 0,
      origem: i % 9 === 4 ? "meu" : "app",
      instrucoes: "Movimento controlado, sem roubar. Expire na fase de esforço.",
      criado_em: quando(-200),
    };
    db.exercicios.push(e);
    ex[nome] = e;
  });

  // ---------------- presets ----------------
  const L = (reps, int = "60s", carga = "") =>
    reps.map((r) => ({ reps: String(r), carga, intervalo: int }));
  db.presets.push(
    {
      id: id("pr"),
      nome: "Séries múltiplas 3x12",
      linhas: L([12, 12, 12]),
      metodo: null,
      ordem: 1,
      padrao: true,
      criado_em: quando(-200),
    },
    {
      id: id("pr"),
      nome: "Pirâmide 12-10-8",
      linhas: L([12, 10, 8], "90s"),
      metodo: "Pirâmide crescente: aumente a carga a cada série.",
      ordem: 2,
      padrao: false,
      criado_em: quando(-200),
    },
    {
      id: id("pr"),
      nome: "Rest-pause na última",
      linhas: L([10, 10, "10 + rest-pause"]),
      metodo: "Na última série: falha, 15 s de pausa, mais reps até a falha.",
      ordem: 3,
      padrao: false,
      criado_em: quando(-200),
    },
    {
      id: id("pr"),
      nome: "Força 4x6",
      linhas: L([6, 6, 6, 6], "120s"),
      metodo: null,
      ordem: 4,
      padrao: false,
      criado_em: quando(-200),
    },
  );

  // ---------------- pastas e rotinas modelo ----------------
  const pasta = (nome, ordem) => {
    const p = { id: id("pa"), nome, ordem, criado_em: quando(-180) };
    db.pastas.push(p);
    return p;
  };
  const pIni = pasta("Iniciantes", 0),
    pHip = pasta("Hipertrofia", 1),
    pEma = pasta("Emagrecimento", 2);

  const TREINOS = {
    fullbody: [
      [
        "Treino 1",
        "Corpo inteiro",
        [
          ["Agachamento livre com barra", [12, 12, 12]],
          ["Supino reto com barra", [12, 12, 12]],
          ["Puxador frontal", [12, 12, 12]],
          ["Desenvolvimento com halteres", [12, 12]],
          ["Mesa flexora", [12, 12]],
          ["Prancha", ["30s", "30s", "30s"]],
        ],
      ],
      [
        "Treino 2",
        "Corpo inteiro",
        [
          ["Leg press 45°", [15, 12, 12]],
          ["Remada baixa no cabo", [12, 12, 12]],
          ["Supino inclinado com halteres", [12, 12]],
          ["Elevação pélvica", [12, 12, 12]],
          ["Rosca direta com barra", [12, 12]],
          ["Tríceps pulley com barra", [12, 12]],
        ],
      ],
    ],
    abc: [
      [
        "Treino A",
        "Peito, ombros e tríceps",
        [
          ["Supino reto com barra", [12, 10, 8, 8]],
          ["Supino inclinado com halteres", [12, 10, 8]],
          ["Crucifixo na máquina", [12, 12, 12]],
          ["Desenvolvimento com halteres", [12, 10, 8]],
          ["Elevação lateral", [15, 12, 12]],
          ["Tríceps pulley com barra", [12, 12, "12 + rest-pause"]],
          ["Tríceps testa", [12, 10, 10]],
        ],
      ],
      [
        "Treino B",
        "Costas, bíceps e abdômen",
        [
          ["Puxador frontal", [12, 10, 8]],
          ["Remada curvada com barra", [12, 10, 8]],
          ["Remada unilateral com halter (serrote)", [12, 12, 12]],
          ["Crucifixo inverso", [15, 15]],
          ["Rosca direta com barra", [12, 10, 8]],
          ["Rosca Scott", [12, 12, "12 + drop"]],
          ["Abdominal supra no solo", [20, 20, 20]],
        ],
      ],
      [
        "Treino C",
        "Pernas e glúteos",
        [
          ["Agachamento livre com barra", [12, 10, 8, 8]],
          ["Leg press 45°", [15, 12, 10]],
          ["Cadeira extensora", [15, 12, "12 + rest-pause"]],
          ["Stiff com barra", [12, 10, 10]],
          ["Mesa flexora", [12, 12, 12]],
          ["Elevação pélvica", [12, 12, 12]],
          ["Panturrilha em pé", [20, 15, 15]],
        ],
      ],
    ],
  };
  const CARGA = {
    "Agachamento livre com barra": 60,
    "Leg press 45°": 180,
    "Cadeira extensora": 50,
    "Mesa flexora": 40,
    "Stiff com barra": 40,
    "Elevação pélvica": 70,
    "Supino reto com barra": 50,
    "Supino inclinado com halteres": 20,
    "Crucifixo na máquina": 40,
    "Puxador frontal": 55,
    "Remada curvada com barra": 40,
    "Remada baixa no cabo": 50,
    "Remada unilateral com halter (serrote)": 22,
    "Desenvolvimento com halteres": 16,
    "Elevação lateral": 8,
    "Crucifixo inverso": 30,
    "Rosca direta com barra": 25,
    "Rosca Scott": 20,
    "Tríceps pulley com barra": 30,
    "Tríceps testa": 20,
    "Panturrilha em pé": 60,
    "Abdominal supra no solo": 0,
    Prancha: 0,
  };

  function criaRotina({
    nome,
    objetivo,
    nivel,
    alunoId = null,
    pastaId = null,
    tipo = "musculacao",
    modelo,
    inicio,
    fim,
    orientacoes,
    modo = "sequencia",
  }) {
    const r = {
      id: id("ro"),
      nome,
      objetivo: objetivo || null,
      nivel: nivel || null,
      aluno_id: alunoId,
      pasta_id: pastaId,
      tipo,
      modo,
      ativa: true,
      excluida_em: null,
      inicio: inicio || null,
      fim: fim || null,
      orientacoes: orientacoes || null,
      ocultar_vencida: false,
      ocultar_antes: false,
      criado_em: quando(alunoId ? -45 : -150),
    };
    db.rotinas.push(r);
    (TREINOS[modelo] || []).forEach(([tn, grupo, itens], ti) => {
      const t = {
        id: id("tr"),
        rotina_id: r.id,
        ordem: ti,
        nome: tn,
        grupo,
        orientacoes:
          ti === 0
            ? "Aqueça 5 min na esteira antes. Intervalo de 60 a 90 s entre as séries."
            : null,
        dias:
          modo === "semana"
            ? [
                [1, 4],
                [2, 5],
                [3, 6],
              ][ti] || []
            : [],
        criado_em: r.criado_em,
      };
      db.treinos.push(t);
      itens.forEach(([en, reps], k) => {
        const e = ex[en];
        const c = alunoId && CARGA[en] != null ? String(CARGA[en]) : "";
        db.treino_exercicios.push({
          id: id("te"),
          treino_id: t.id,
          exercicio_id: e.id,
          ordem: k,
          combinado: false,
          linhas: reps.map((x) => ({ reps: String(x), carga: c, intervalo: "60s" })),
          series: null,
          carga: null,
          intervalo: null,
          metodo: /rest|drop/.test(reps.join())
            ? "Última série: até a falha, 15 s de pausa e mais reps."
            : null,
          observacao: k === 0 ? "Desça até a coxa passar da paralela, coluna neutra." : null,
          video_url: null,
          alternativos:
            en === "Leg press 45°"
              ? [{ id: ex["Agachamento búlgaro"].id, nome: "Agachamento búlgaro", video_url: null }]
              : [],
        });
      });
    });
    if (tipo === "aerobico") {
      [
        [
          "TREINO AERÓBICO 1",
          "PÓS-TREINO DE MUSCULAÇÃO",
          "Esteira: 5 min a 6 km/h, depois 15 min a 8 km/h (zona 2). Termine com 3 min caminhando.",
        ],
        [
          "TREINO AERÓBICO 2",
          "DIAS SEM MUSCULAÇÃO",
          "Intervalado: 6x (1 min a 11 km/h + 2 min a 6 km/h).",
        ],
      ].forEach(([tn, g, o], ti) =>
        db.treinos.push({
          id: id("tr"),
          rotina_id: r.id,
          ordem: ti,
          nome: tn,
          grupo: g,
          orientacoes: o,
          dias: [],
          criado_em: r.criado_em,
        }),
      );
    }
    return r;
  }
  const mFull = criaRotina({
    nome: "Full body iniciante",
    objetivo: "Adaptação",
    nivel: "Iniciante",
    pastaId: pIni.id,
    modelo: "fullbody",
  });
  criaRotina({
    nome: "ABC hipertrofia",
    objetivo: "Hipertrofia",
    nivel: "Intermediário",
    pastaId: pHip.id,
    modelo: "abc",
  });
  criaRotina({
    nome: "Full body + aeróbico",
    objetivo: "Emagrecimento",
    nivel: "Iniciante",
    pastaId: pEma.id,
    modelo: "fullbody",
  });
  criaRotina({ nome: "Aeróbico zona 2", tipo: "aerobico", pastaId: pEma.id });

  // ---------------- alunos ----------------
  // perfil de frequência: dias por semana e há quantos dias parou (0 = treinando)
  const ALUNOS = [
    ["Lucas Andrade", "M", "intermediario", -400, "abc", 4, 0, "u-aluno"],
    ["Mariana Costa", "F", "iniciante", -120, "fullbody", 3, 0, "u-2"],
    ["Rafael Lima", "M", "avancado", -900, "abc", 5, 0, "u-3"],
    ["Juliana Souza", "F", "iniciante", -200, "fullbody", 2, 1, "u-4"],
    ["Pedro Henrique Martins", "M", "intermediario", -260, "abc", 3, 9, "u-5"],
    ["Camila Rocha", "F", "iniciante", -75, "fullbody", 4, 0, "u-6"],
    ["Bruno Alves", "M", "iniciante", -150, "fullbody", 2, 26, "u-7"],
    ["Fernanda Oliveira", "F", "intermediario", -330, "abc", 4, 2, "u-8"],
    ["Gabriel Santos", "M", "iniciante", -40, "fullbody", 3, 0, null],
    ["Ana Beatriz Ferreira", "F", "iniciante", -3, null, 0, 0, null],
  ];
  const alunos = ALUNOS.map(([nome, sexo, nivel, desde, modelo, freq, parou, uid], i) => {
    const pn = nome.split(" ")[0].toLowerCase();
    const a = {
      id: id("al"),
      nome,
      sexo,
      email: `${pn}.demo@example.invalid`,
      whatsapp: `0000${String(1000000 + i * 1234567).slice(0, 7)}`,
      data_nascimento: `${1985 + ((i * 3) % 18)}-0${1 + (i % 9)}-1${i % 9}`,
      altura_cm: sexo === "M" ? 172 + i : 160 + i,
      nivel_inicial: nivel,
      inicio_treino: dia(desde),
      criado_em: quando(desde),
      ativo: true,
      user_id: uid,
      token: "demo" + pn + i,
      ranking: i !== 4,
      pace: i % 2 ? "6:30" : null,
      anotacoes:
        i === 0
          ? "Joelho direito sensível em agachamento profundo. Prefere treinar de manhã."
          : null,
      testes_video: i === 0,
      faixa_avisada: null,
      novo_pelo_link: i === 9,
      origem_link: null,
      convidado_em: uid ? quando(desde) : null,
    };
    db.alunos.push(a);
    a._modelo = modelo;
    a._freq = freq;
    a._parou = parou;
    return a;
  });
  alunos.forEach((a, i) => {
    if (!a._modelo) return;
    const r = criaRotina({
      nome: a._modelo === "abc" ? "ABC hipertrofia" : "Full body iniciante",
      objetivo: a._modelo === "abc" ? "Hipertrofia" : "Adaptação",
      nivel: a.nivel_inicial === "iniciante" ? "Iniciante" : "Intermediário",
      alunoId: a.id,
      modelo: a._modelo,
      inicio: dia(-45),
      fim: dia(45),
      orientacoes: "Faça os treinos em sequência. Registre a carga de todas as séries.",
    });
    a._rotina = r;
    if (i === 0 || i === 3)
      a._aer = criaRotina({
        nome: "TREINO AERÓBICO",
        tipo: "aerobico",
        alunoId: a.id,
        inicio: dia(-30),
      });
  });
  // rotina antiga arquivada do Lucas
  const velha = criaRotina({
    nome: "Full body (adaptação)",
    objetivo: "Adaptação",
    nivel: "Iniciante",
    alunoId: alunos[0].id,
    modelo: "fullbody",
    inicio: dia(-120),
    fim: dia(-46),
  });
  velha.ativa = false;

  // ---------------- sessões (treinos feitos) ----------------
  const COMENT = [
    "Senti o joelho no agachamento",
    "Treino pesado hoje, gostei!",
    "Faltou tempo, fiz metade",
    "Aumentei a carga no supino",
    null,
    null,
    null,
    null,
    null,
  ];
  alunos.forEach((a, ai) => {
    if (!a._rotina) return;
    const ts = db.treinos
      .filter((t) => t.rotina_id === a._rotina.id)
      .sort((x, y) => x.ordem - y.ordem);
    let k = 0;
    for (let d = -60; d <= 0; d++) {
      if (d > -a._parou) break;
      const w = new Date(H);
      w.setDate(w.getDate() + d);
      const dow = w.getDay();
      if (dow === 0) continue;
      if (rnd() > a._freq / 6) continue;
      if (d === 0 && ai !== 2) continue; // hoje só o Rafael já treinou
      const t = ts[k++ % ts.length];
      const itens = db.treino_exercicios
        .filter((x) => x.treino_id === t.id)
        .sort((x, y) => x.ordem - y.ordem);
      const feitos = rnd() < 0.85 ? itens.length : Math.ceil(itens.length / 2);
      const prog = 1 + (d + 60) / 400; // cargas sobem com o tempo
      let vol = 0;
      const linhas = [];
      itens.forEach((te, j) => {
        const e = db.exercicios.find((x) => x.id === te.exercicio_id);
        const base = CARGA[e.nome] ?? 10;
        const series = te.linhas.map((l) => {
          const reps = parseInt(l.reps) || 12;
          const carga = Math.round(base * prog * (ai === 2 ? 1.4 : ai === 1 || ai === 5 ? 0.6 : 1));
          return { carga, reps, feita: j < feitos };
        });
        const v = series.filter((x) => x.feita).reduce((s, x) => s + x.carga * x.reps, 0);
        vol += v;
        if (ai <= 2)
          linhas.push({
            treino_exercicio_id: te.id,
            exercicio_id: e.id,
            exercicio_nome: e.nome,
            ordem: j,
            feito: j < feitos,
            series,
            volume_kg: v,
            troca: null,
          });
      });
      const ses = {
        id: id("se"),
        aluno_id: a.id,
        rotina_id: a._rotina.id,
        treino_id: t.id,
        treino_nome: t.nome,
        treino_grupo: t.grupo,
        data: dia(d),
        iniciada_em: quando(d, 6 + (ai % 3) * 5),
        concluida_em: quando(d, 7 + (ai % 3) * 5),
        total_exercicios: itens.length,
        feitos,
        conta: feitos * 2 >= itens.length,
        volume_kg: vol,
        esforco: 6 + Math.floor(rnd() * 4),
        comentario: d > -10 ? pick(COMENT) : null,
        resolvido: d < -5,
        duracao_min: 45 + Math.floor(rnd() * 30),
        bonus_cargas: rnd() < 0.6 ? 10 : 0,
        bonus_recordes: 0,
        recordes: rnd() < 0.2 ? 1 : 0,
        criado_em: quando(d, 8),
      };
      ses.bonus_recordes = ses.recordes * 5;
      db.sessoes.push(ses);
      linhas.forEach((l) => db.sessao_exercicios.push({ id: id("sx"), sessao_id: ses.id, ...l }));
    }
    if (a._aer) {
      const ta = db.treinos.filter((t) => t.rotina_id === a._aer.id);
      for (let d = -20; d < 0; d += 3)
        db.sessoes.push({
          id: id("se"),
          aluno_id: a.id,
          rotina_id: a._aer.id,
          treino_id: ta[0].id,
          treino_nome: ta[0].nome,
          treino_grupo: ta[0].grupo,
          data: dia(d),
          concluida_em: quando(d, 9),
          total_exercicios: 1,
          feitos: 1,
          conta: false,
          volume_kg: 0,
          esforco: 5,
          comentario: null,
          resolvido: true,
          duracao_min: 25,
          bonus_cargas: 0,
          bonus_recordes: 0,
          recordes: 0,
          criado_em: quando(d, 9),
        });
    }
  });

  // ---------------- avaliações físicas ----------------
  const anamnese = (a, dor) => ({
    consentimento: true,
    nome: a.nome,
    nasc: a.data_nascimento,
    sexo: a.sexo === "M" ? "Masculino" : "Feminino",
    altura: a.altura_cm,
    peso: a.sexo === "M" ? 82 : 63,
    objetivo: ["Hipertrofia"],
    dor: dor ? ["Joelho"] : ["Não sinto dor"],
    dorNivel: dor ? 3 : null,
    sonoH: "7",
    estresse: "Moderado",
    agua: "2 litros",
    diasSem: "4",
    horario: "Manhã",
    local: "Academia",
    parq: [],
  });
  const RES = (nota) => [
    [
      "agachamento",
      nota[0],
      {
        repeticoes: [
          { passou: true, medidas: { angTronco: 38, angCanela: 31 } },
          { passou: nota[0] >= 2 },
          { passou: nota[0] >= 3 },
        ],
        reteste: nota[0] < 2 ? true : null,
      },
    ],
    [
      "ombro",
      nota[1],
      {
        lista: [
          { rotulo: "Distância entre as mãos (dir. em cima)", valor: "6 cm" },
          { rotulo: "Distância entre as mãos (esq. em cima)", valor: "11 cm" },
        ],
      },
    ],
    [
      "perna",
      nota[2],
      {
        lista: [
          { rotulo: "Perna direita", valor: "78°" },
          { rotulo: "Perna esquerda", valor: "74°" },
        ],
      },
    ],
    [
      "tornozelo",
      nota[3],
      {
        lista: [
          { rotulo: "Direito", valor: "9 cm" },
          { rotulo: "Esquerdo", valor: "7 cm" },
        ],
      },
    ],
    ["wells", nota[4], { lista: [{ rotulo: "Alcance", valor: "24 cm" }] }],
  ];
  function avaliacao(a, numero, diasAtras, status, notas, dor) {
    const v = {
      id: id("av"),
      aluno_id: a.id,
      numero,
      status,
      criada_em: quando(-diasAtras - 1),
      concluida_em: status === "em_andamento" ? null : quando(-diasAtras),
      reavaliar_em: status === "em_andamento" ? null : dia(60 - diasAtras),
      anamnese: anamnese(a, dor),
      aerobico: notas
        ? {
            vini: 6,
            vfinal: 13,
            seg: 80,
            vmax: 12.7,
            pse: { 6: 2, 7: 3, 8: 3, 9: 4, 10: 5, 11: 6, 12: 8, 13: 10 },
          }
        : null,
      fotos: [],
      recomendacoes:
        status === "revisada"
          ? "Priorizar mobilidade de tornozelo antes dos treinos de perna. Pode progredir carga no agachamento."
          : null,
      observacoes_treinador: status === "revisada" ? "Boa evolução de mobilidade." : null,
    };
    db.avaliacoes.push(v);
    if (notas)
      RES(notas).forEach(([teste, nota, medidas]) =>
        db.resultados.push({
          id: id("rs"),
          avaliacao_id: v.id,
          teste,
          lado: null,
          nota,
          medidas,
          achados: [
            {
              tipo: nota >= 2 ? "ok" : "alerta",
              titulo: nota >= 2 ? "Dentro do esperado" : "Atenção",
              texto:
                nota >= 2
                  ? "Boa amplitude."
                  : "Mobilidade limitada: incluir exercícios corretivos.",
            },
          ],
        }),
      );
    return v;
  }
  avaliacao(alunos[0], 1, 100, "revisada", [1, 2, 2, 1, 2], true);
  avaliacao(alunos[0], 2, 40, "concluida", [2, 2, 3, 2, 2], true);
  avaliacao(alunos[1], 1, 20, "concluida", [2, 3, 2, 2, 3], false);
  avaliacao(alunos[2], 1, 75, "revisada", [3, 3, 2, 3, 2], false);
  avaliacao(alunos[3], 1, 1, "em_andamento", null, false);
  avaliacao(alunos[4], 1, 70, "concluida", [1, 1, 2, 1, 1], false);
  avaliacao(alunos[7], 1, 30, "concluida", [2, 2, 2, 3, 2], false);

  // ---------------- dúvidas, extras, fotos, análises, arquivos, links ----------------
  db.duvidas.push(
    {
      id: id("du"),
      aluno_id: alunos[0].id,
      pergunta: "Posso trocar o agachamento livre pelo hack quando o rack estiver ocupado?",
      resposta:
        "Pode sim. O hack trabalha os mesmos músculos com a coluna mais apoiada. Mantenha as mesmas séries e repetições.",
      dor: false,
      resolvido: false,
      criado_em: quando(-1, 8),
    },
    {
      id: id("du"),
      aluno_id: alunos[3].id,
      pergunta: "Meu joelho dói no leg press, o que faço?",
      resposta:
        "Diminua a amplitude e a carga hoje e avise seu personal. Se a dor continuar, pare o exercício.",
      dor: true,
      resolvido: false,
      criado_em: quando(-2, 19),
    },
    {
      id: id("du"),
      aluno_id: alunos[1].id,
      pergunta: "Quanto tempo de descanso entre as séries?",
      resposta: "Use o intervalo da ficha: 60 s na maioria dos exercícios.",
      dor: false,
      resolvido: true,
      criado_em: quando(-8, 7),
    },
  );
  db.treinos_extras.push(
    {
      id: id("ex2"),
      aluno_id: alunos[0].id,
      data: dia(0),
      nome: "Mobilidade de tornozelo",
      instrucoes:
        "3 voltas: 10 avanços de joelho na parede de cada lado + 30 s de alongamento de panturrilha.",
      video_url: null,
      feito_em: null,
      criado_em: quando(-1),
    },
    {
      id: id("ex2"),
      aluno_id: alunos[0].id,
      data: dia(3),
      nome: "Core extra",
      instrucoes: "Prancha 3x40 s e prancha lateral 3x20 s de cada lado.",
      video_url: null,
      feito_em: null,
      criado_em: quando(-1),
    },
  );
  ["frente", "lado", "costas"].forEach((pose) =>
    [-35, -5].forEach((d, k) =>
      db.fotos_progresso.push({
        id: id("fp"),
        aluno_id: alunos[0].id,
        data: dia(d),
        pose,
        caminho: `demo/${alunos[0].id}/${dia(d)}-${pose}.jpg`,
        peso_kg: k ? 81.2 : 82.6,
        criado_em: quando(d),
      }),
    ),
  );
  db.analises_video.push(
    {
      id: id("an"),
      aluno_id: alunos[0].id,
      exercicio_nome: "Agachamento livre com barra",
      variante: "barra",
      criado_em: quando(-6, 8),
      reps: 10,
      reps_boas: 8,
      nota: 2,
      resumo:
        "8 de 10 repetições na profundidade certa. Nas duas últimas o quadril subiu antes do peito.",
      foto: null,
      visto: false,
    },
    {
      id: id("an"),
      aluno_id: alunos[2].id,
      exercicio_nome: "Agachamento livre com barra",
      variante: "barra",
      criado_em: quando(-3, 17),
      reps: 8,
      reps_boas: 8,
      nota: 3,
      resumo: "Todas as repetições dentro do ideal.",
      foto: null,
      visto: true,
    },
  );
  db.arquivos_aluno.push({
    id: id("ar"),
    aluno_id: alunos[0].id,
    nome: "Plano alimentar (exemplo).pdf",
    caminho: `demo/${alunos[0].id}/plano.pdf`,
    tamanho: 182000,
    criado_em: quando(-20),
  });
  const lk = {
    id: id("lk"),
    nome: "Desafio 30 dias",
    descricao: "Desafio de verão: 30 dias de treino com ranking próprio.",
    tipo: "desafio",
    codigo: "desafio30",
    ativo: true,
    inicio: dia(-5),
    fim: dia(25),
    inscricao_ate: dia(5),
    rotina_modelo_id: mFull.id,
    criado_em: quando(-10),
  };
  db.links_cadastro.push(lk, {
    id: id("lk"),
    nome: "Cadastro geral",
    descricao: null,
    tipo: "cadastro",
    codigo: "cadastro",
    ativo: true,
    inicio: null,
    fim: null,
    inscricao_ate: null,
    rotina_modelo_id: null,
    criado_em: quando(-60),
  });
  alunos[9].origem_link = lk.id;
  alunos[8].origem_link = lk.id;
  const rAna = criaRotina({
    nome: "Full body iniciante",
    objetivo: "Adaptação",
    nivel: "Iniciante",
    alunoId: alunos[9].id,
    modelo: "fullbody",
    inicio: dia(-3),
  });
  rAna.ativa = true;

  alunos.forEach((a) => {
    delete a._modelo;
    delete a._freq;
    delete a._parou;
    delete a._rotina;
    delete a._aer;
  });
  return db;
}
