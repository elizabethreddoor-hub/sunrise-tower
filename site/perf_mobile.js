// 畫質、陰影更新與名牌位移。只服務首頁，不讀寫後端、不含任何金鑰。
export function liteDevice() {
  return matchMedia('(pointer: coarse)').matches || innerWidth < 760;
}
var KEY = 'p7_quality';
export function readQuality() {
  try { var v = localStorage.getItem(KEY); return v === 'save' || v === 'high' ? v : ''; }
  catch (e) { return ''; }
}
export function writeQuality(v) {
  try { localStorage.setItem(KEY, v); } catch (e) {}
}
export function mountQualityButton(onPick) {
  var b = document.createElement('button');
  b.id = 'qtog'; b.type = 'button';
  b.addEventListener('click', function () { onPick(b.dataset.mode === 'save' ? 'high' : 'save'); });
  document.body.appendChild(b);
  return { set: function (mode) {
    b.dataset.mode = mode;
    b.textContent = mode === 'save' ? '畫質：省電' : '畫質：高';
    b.title = mode === 'save' ? '目前省電，點一下改回高畫質' : '目前高畫質，點一下改為省電';
    b.setAttribute('aria-label', b.textContent);
  } };
}
// 每 2 幀更新一次；鏡頭或角色一下子移動很多時立刻更新，避免影子拖在後面。
export function makeShadowGate() {
  var n = 0, cam = { x: 1e9, y: 0, z: 0 }, sig = 1e9;
  return function (camera, charSig) {
    n += 1;
    var dx = camera.position.x - cam.x, dy = camera.position.y - cam.y, dz = camera.position.z - cam.z;
    var jump = dx * dx + dy * dy + dz * dz > 0.04 || Math.abs(charSig - sig) > 0.35;
    if (n <= 2 || n % 2 === 0 || jump) {
      cam.x = camera.position.x; cam.y = camera.position.y; cam.z = camera.position.z; sig = charSig;
      return true;
    }
    return false;
  };
}
export function watchAvgFps(ms, onDone) {
  var n = 0, t0 = 0;
  function step(now) {
    if (document.hidden) { t0 = 0; n = 0; requestAnimationFrame(step); return; }
    if (!t0) t0 = now;
    n += 1;
    if (now - t0 < ms) requestAnimationFrame(step);
    else onDone(n / ((now - t0) / 1000));
  }
  requestAnimationFrame(step);
}
export function placeOverlay(el, x, y, slot, kx, ky) {
  var px = slot[kx], py = slot[ky];
  if (px != null && Math.abs(px - x) < 0.5 && Math.abs(py - y) < 0.5) return;
  slot[kx] = x; slot[ky] = y;
  el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-100%)';
}
export function showOverlay(el, on, slot, key) {
  if (slot[key] === on) return;
  slot[key] = on;
  el.style.display = on ? 'block' : 'none';
}
export function textOverlay(el, text, slot, key) {
  if (slot[key] === text) return;
  slot[key] = text;
  el.textContent = text;
}
