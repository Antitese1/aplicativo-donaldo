import { brand, icon, initials } from "../../shared/ui.js";

export function header(app, name, greeting, date) {
  return `<div class="student-bar"><div class="split-line">
    <a class="app-brand" href="#/inicio">${brand}${app}</a>
    <a class="student-avatar" href="#/perfil" aria-label="Seu perfil">${initials(name)}</a>
  </div></div>
  <div class="app-heading"><div><h1>${greeting}!</h1><p>${date}</p></div></div>`;
}

export function shortcut(symbol, title, subtitle, attrs, alert = false) {
  const tag = attrs.includes("data-duvida") ? "button" : "a";
  return `<${tag} class="student-link${alert ? " attention" : ""}" ${attrs}>
    ${icon(symbol, 23)}<span><strong>${title}</strong><small>${subtitle}</small></span>${icon("right", 16)}
  </${tag}>`;
}

export function weekly(week, today, days) {
  const calendar = week.dias
    .map((day, i) => {
      const done = week.feitos.has(day);
      return `<span class="${done ? "done" : ""}" ${today === day ? 'aria-current="date"' : ""}>
      ${days[i]}<b title="${day}">${done ? '<span aria-label="Treino concluído">✓</span>' : Number(day.slice(8))}</b></span>`;
    })
    .join("");
  return `<div class="student-week">
    <a href="#/evolucao" class="weekly-link">
      <div class="split-line"><h2>Frequência</h2><span>${week.n} dia${week.n === 1 ? "" : "s"} nesta semana ${icon("right", 16)}</span></div>
      <div class="week-days">${calendar}</div>
    </a>
    <a class="weekly-rank" href="#/ranking">${icon("trophy")}<strong>Ranking semanal</strong><span>${week.pts} pts</span>${icon("right", 16)}</a>
  </div>`;
}
