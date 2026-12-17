// Compatibilidade com celulares mais antigos (iPhone com iOS 15, Android com navegador antigo).
// ctx.roundRect só existe a partir do Safari 16 / Chrome 99: sem ele, o replay quebrava.
for (const C of [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D]) {
  if (!C || C.prototype.roundRect) continue;
  C.prototype.roundRect = function (x, y, w, h, r = 0) {
    let rr = Array.isArray(r) ? r[0] ?? 0 : typeof r === 'object' ? r.x ?? 0 : r;
    rr = Math.max(0, Math.min(rr, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + rr, y);
    this.arcTo(x + w, y, x + w, y + h, rr);
    this.arcTo(x + w, y + h, x, y + h, rr);
    this.arcTo(x, y + h, x, y, rr);
    this.arcTo(x, y, x + w, y, rr);
    this.closePath();
  };
}
