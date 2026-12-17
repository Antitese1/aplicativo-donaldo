const rows = document.querySelector(".series");
rows.addEventListener("input", () => {
  const done = rows.querySelectorAll(":checked").length;
  document.querySelector("meter").value = done;
  document.querySelector("#total").textContent = done + " de 4 séries";
  document.querySelector("#state").textContent =
    done === 4
      ? "Exercício concluído. A seguir, leg press 45°."
      : "Alteração registrada nesta prévia.";
});
const normalize = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
document.querySelector("input[type=search]").addEventListener("input", (event) => {
  const term = normalize(event.target.value);
  const people = document.querySelectorAll("#people details");
  let visible = 0;
  for (const person of people) {
    const name = person.querySelector("summary").firstChild.textContent;
    person.hidden = !normalize(name).includes(term);
    if (!person.hidden) visible++;
  }
  document.querySelector("#count").textContent =
    visible === 1 ? "1 pendência" : visible + " pendências";
  document.querySelector("#empty").hidden = visible > 0;
});
