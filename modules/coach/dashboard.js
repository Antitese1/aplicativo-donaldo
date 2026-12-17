import { icon, initials } from "../../shared/ui.js";

const filters = [
  ["all", "Todos"],
  ["review", "Avaliações"],
  ["training", "Treinos"],
  ["contact", "Contato"],
];

function category(type) {
  if (["revisar", "reav", "aval"].includes(type)) return "review";
  if (["sem", "vence"].includes(type)) return "training";
  return "contact";
}

export function dashboard({
  main,
  students,
  alerts,
  sessions,
  greeting,
  date,
  counters,
  days,
  rate,
  state,
  escape,
  normalize,
  openStudent,
}) {
  const priorities = ["revisar", "reav", "sem", "vence", "sumiu", "app", "faixa", "niver", "aval"];
  const rows = students
    .map((student) => ({
      student,
      items: alerts
        .filter((item) => item.a.id === student.id)
        .sort((a, b) => priorities.indexOf(a.tipo) - priorities.indexOf(b.tipo)),
    }))
    .sort(
      (a, b) =>
        (a.items.length ? priorities.indexOf(a.items[0].tipo) : 99) -
        (b.items.length ? priorities.indexOf(b.items[0].tipo) : 99),
    );

  const totals = days.map(
    (date) =>
      new Set(
        sessions
          .filter((s) => s.conta && s.data === date)
          .map((s) => s.aluno_id)
          .filter((id) => students.some((a) => a.id === id)),
      ).size,
  );
  const bars = days
    .map((day, i) => {
      const label = new Date(day + "T12:00")
        .toLocaleDateString("pt-BR", { weekday: "short" })
        .replace(".", "");
      return `<span><b>${totals[i]}</b><i style="height:${Math.max(2, (65 * totals[i]) / Math.max(1, ...totals))}px"></i>${label}</span>`;
    })
    .join("");

  const tools = [
    ["feedbacks", "chat", "Feedbacks", counters.feedback],
    ["atualizacoes", "bell", "Atualizações", counters.alerts],
    ["duvidas", "heart", "Dúvidas da IA", counters.questions],
    ["frequencia", "chart", "Relatório de frequência"],
    ["links", "link", "Cadastro e desafios", counters.signups],
    ["alunos", "user", "Todos os alunos", students.length],
  ];
  main.innerHTML = `
    <div class="app-heading"><div><h1>${escape(greeting)}</h1><p>${escape(date)}</p></div>
      <button class="app-action" id="add" aria-label="Adicionar aluno">${icon("plus")} Adicionar aluno</button>
    </div>
    <div class="coach-dashboard">
      <div class="mobile-tools">
      ${tools
        .slice(0, 3)
        .map(
          ([path, key, label, n]) => `<a href="#/${path}">${icon(key, 18)}${label}<b>${n}</b></a>`,
        )
        .join("")}
      </div>
      <section class="coach-queue">
        <div class="split-line"><h2>Acompanhamento</h2><a class="icon-link" href="#/alunos">Alunos ${icon("arrow", 16)}</a></div>
        <div class="coach-search">${icon("search")}<input id="queue-search" type="search" placeholder="Buscar aluno por nome…" aria-label="Buscar aluno por nome" autocomplete="off"></div>
        <div class="coach-filters">${filters.map(([key, name]) => `<button data-filter="${key}">${name}</button>`).join("")}</div>
        <div id="queue-count" role="status"></div>
        <div id="queue-results"></div>
      </section>
      <aside class="coach-side">
        <div class="coach-activity">
          <a href="#/retencao"><span>Retenção e engajamento</span>${icon("arrow")}</a>
          <p><b>${rate}%</b> dos alunos com acesso treinaram nos últimos 7 dias</p>
          <a class="activity-bars" href="#/frequencia" aria-label="Alunos que treinaram por dia. Abrir relatório de frequência">${bars}</a>
        </div>
        <div class="coach-tools">
          <h2>Atalhos</h2>
          ${tools.map(([path, key, label, n]) => `<a href="#/${path}">${icon(key)}<span>${label}</span>${n ? `<b class="${path === "duvidas" && counters.pain ? "priority" : ""}">${n}</b>` : ""}${icon("right", 16)}</a>`).join("")}
        </div>
      </aside>
    </div>`;
  const input = main.querySelector("#queue-search");
  input.value = state.term;
  const results = main.querySelector("#queue-results");
  const buttons = main.querySelectorAll("[data-filter]");
  let rowsForDirectory = [];
  function draw() {
    for (const button of buttons) {
      button.setAttribute("aria-pressed", button.dataset.filter === state.filter);
    }
    const matches = rows.filter(
      ({ student, items }) =>
        normalize(student.nome).includes(normalize(state.term.trim())) &&
        (state.filter === "all" || items.some((i) => category(i.tipo) === state.filter)),
    );
    rowsForDirectory = matches.map(({ student }) => ({ id: student.id, nome: student.nome }));
    main.querySelector("#queue-count").textContent =
      `${matches.length} aluno${matches.length === 1 ? "" : "s"} · pendências primeiro`;
    results.innerHTML =
      matches
        .map(({ student, items }) => {
          const relevant =
            state.filter === "all" ? items : items.filter((i) => category(i.tipo) === state.filter);
          const review = relevant.some((i) => i.tipo === "revisar");
          const title = escape(student.nome);
          return `<div class="queue-row">
        <a href="#/aluno/${student.id}" class="queue-name">
          <span class="coach-initials" aria-hidden="true">${escape(initials(student.nome))}</span>
          <span><b>${title}</b><small>${relevant.map((i) => escape(i.txt)).join(" · ") || "Sem pendências"}</small></span>
        </a>
        ${
          review
            ? `<a class="review-link" href="/painel.html?aluno=${encodeURIComponent(student.id)}" target="_blank" rel="noopener" aria-label="Revisar avaliação de ${title} em outra aba">Revisar ${icon("arrow", 16)}</a>`
            : `<a class="open-profile" href="#/aluno/${student.id}" aria-label="Ficha de ${title}">${icon("right")}</a>`
        }
      </div>`;
        })
        .join("") ||
      '<div class="no-match">Nenhum aluno encontrado.<button class="icon-link" id="reset-search">Limpar filtros</button></div>';
    const reset = results.querySelector("#reset-search");
    if (reset)
      reset.onclick = () => {
        state.filter = "all";
        state.term = input.value = "";
        draw();
        input.focus();
      };
  }
  input.oninput = () => {
    state.term = input.value;
    draw();
  };
  buttons.forEach(
    (button) =>
      (button.onclick = () => {
        state.filter = button.dataset.filter;
        draw();
      }),
  );
  results.onclick = (event) => {
    if (event.target.closest('a[href^="#/aluno/"]')) openStudent(rowsForDirectory);
  };
  draw();
}

export function directory(list, current, escape) {
  if (!list?.length || !list.some(({ id }) => id === current)) return "";
  return `<aside class="class-list" aria-label="Alunos da lista">
    <div class="split-line"><h2>Alunos</h2><span>${list.length}</span></div>
    ${list
      .map(
        ({
          id,
          nome,
        }) => `<a href="#/aluno/${encodeURIComponent(id)}" ${id === current ? 'aria-current="page"' : ""}>
    ${escape(nome)} ${icon("right", 16)}</a>`,
      )
      .join("")}
    </aside>`;
}
