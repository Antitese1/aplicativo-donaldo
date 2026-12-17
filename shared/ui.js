const paths = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  back: "M20 12H4m7-7-7 7 7 7",
  right: "m9 5 7 7-7 7",
  down: "m5 9 7 7 7-7",
  home: "M3 10 12 3l9 7v10H15v-7H9v7H3z",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0",
  weights: "m6 6 12 12M3 9l6-6m-3 9 6-6m0 12 6-6m-3 9 6-6M3 3l2 2m14 14 2 2",
  chat: "M20 11a8 8 0 0 1-8 8H9l-6 3 1.7-6A9 9 0 1 1 20 11ZM8 10h8m-8 4h5",
  form: "M9 5H5v16h14V5h-4M9 3h6v4H9zM8 12h8m-8 4h5",
  heart: "M2 12h5l3-6 4 12 3-6h5",
  chart: "M4 20v-6m6 6V9m6 11V4m5 16H2",
  note: "M4 3h16v13l-5 5H4zM8 8h8m-8 4h5m2 9v-5h5",
  folder: "M3 6a2 2 0 0 1 2-2h5l3 3h7a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18",
  plus: "M5 12h14M12 5v14",
  trophy: "M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v6m-4 1h8",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
  check: "m4 12 5 5L20 6",
  bell: "M5 10a7 7 0 1 1 14 0v4l2 3H3l2-3zM10 20q2 3 4 0",
  link: "M10 14l4-4m-5 1-3 1a5 5 0 0 0 7 7l2-3m0-3 3-1a5 5 0 0 0-7-7l-2 3",
  timer: "M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM9 2h6m-3 4V2m6 6 2-2m-8 8 3-4",
  swap: "M3 8h17l-4-4M21 16H4l4 4",
  video: "M2 5h13v14H2zM15 10l7-4v12l-7-4z",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
};
export function icon(key, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}

export function initials(name) {
  const parts = ((name || "").trim() || "?").split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts.at(-1)[0] : "")).toUpperCase();
}
export const brand =
  '<svg class="brand-mark" aria-hidden="true" viewBox="0 0 42 28" width="38" height="26"><path fill="currentColor" d="M1 26 13 2h8L9 26zm12 0L25 2h8L21 26zm12 0 9-18h8l-9 18z"/></svg>';
