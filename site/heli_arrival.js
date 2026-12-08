// 紅九九屋頂：直升機飛來、降落、佔位角色走出並站在機旁。
// 不讀後端、不送請求。旋翼留在直升機群組裡，不進樓體的靜態合併。
import { HELI_GUEST } from './heli_guest.js';

const T_IN = 8, T_HOVER = 4, T_DOWN = 5, T_WALK = 2.4;
const T_LAND = T_IN + T_HOVER + T_DOWN;
const T_END = T_LAND + T_WALK;
const KEY = 'p7_heli_arr';

function clamp01(u) { return u < 0 ? 0 : u > 1 ? 1 : u; }
function smooth(u) { u = clamp01(u); return u * u * (3 - 2 * u); }
function bez(a, b, c, u) { const k = 1 - u; return a * k * k + 2 * b * k * u + c * u * u; }
function ang(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }

function blockGuest(THREE) {
  const g = new THREE.Group(); g.name = 'HELI_GUEST';
  const skin = new THREE.MeshLambertMaterial({ color: 0x8A8A8A });
  const dark = new THREE.MeshLambertMaterial({ color: 0x5C6166 });
  const add = (w, h, d, x, y, z, mat, parent) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; m.raycast = () => {};
    (parent || g).add(m); return m;
  };
  const hip = .62;
  const legL = new THREE.Group(); legL.position.set(-.12, hip, 0); g.add(legL);
  const legR = new THREE.Group(); legR.position.set(.12, hip, 0); g.add(legR);
  add(.2, .62, .22, 0, -.31, 0, dark, legL);
  add(.2, .62, .22, 0, -.31, 0, dark, legR);
  add(.5, .62, .3, 0, hip + .28, 0, skin);
  add(.36, .36, .36, 0, hip + .86, 0, skin);
  add(.15, .5, .16, -.34, hip + .32, 0, dark);
  add(.15, .5, .16, .34, hip + .32, 0, dark);
  g.scale.setScalar(1.15);
  g.userData.legs = [legL, legR];
  g.visible = false;
  return g;
}

export function attachHeliArrival(ctx) {
  const { THREE, scene, camera, SHOT, root, main, tail, pad } = ctx;
  const Q = new URLSearchParams(location.search);
  const guest = blockGuest(THREE);
  scene.add(guest);
  const tag = document.createElement('div');
  tag.className = 'ntag'; tag.textContent = HELI_GUEST.teamLabel; tag.style.display = 'none';
  const host = document.getElementById('three'); if (host) host.appendChild(tag);
  const P0 = { x: pad.x - 40, y: pad.y + 12, z: pad.z - 20 };
  const P1 = { x: pad.x - 20, y: pad.y + 8.5, z: pad.z - 10 };
  const P2 = { x: pad.x, y: pad.y + 4.8, z: pad.z };
  const door = { x: pad.x + .78, z: pad.z + .4 };
  const stand = { x: pad.x + 1.9, z: pad.z + .2 };
  const sample = (u) => ({ x: bez(P0.x, P1.x, P2.x, u), y: bez(P0.y, P1.y, P2.y, u), z: bez(P0.z, P1.z, P2.z, u) });
  const endYaw = (() => { const a = sample(.9), b = sample(1); return Math.atan2(b.x - a.x, b.z - a.z); })();
  let mode = 'parked', clock = 0, spinM = .62, spinT = .5, prevYaw = 0, omega = .4;
  const econ = () => document.documentElement.dataset.lite === '1' || document.documentElement.dataset.q === 'save';
  const flightW = () => econ() ? 6.5 : 11;
  const idleW = () => econ() ? .22 : .4;
  function seen() { try { return localStorage.getItem(KEY) === HELI_GUEST.id; } catch (e) { return false; } }
  function mark() { try { localStorage.setItem(KEY, HELI_GUEST.id); } catch (e) {} }
  function legs(swing) {
    const L = guest.userData.legs; if (!L) return;
    L[0].rotation.x = swing; L[1].rotation.x = -swing;
  }
  function placeGuest(x, z, y, ry) {
    guest.visible = true; guest.position.set(x, y, z); guest.rotation.y = ry;
    window.P7_heliGuest = { x, y, z, visible: true };
  }
  function hideGuest() {
    guest.visible = false; legs(0); guest.rotation.z = 0;
    if (tag) tag.style.display = 'none';
    window.P7_heliGuest = { x: stand.x, y: pad.y, z: stand.z, visible: false };
  }
  function tagAt() {
    if (!tag || !camera) return;
    const team = document.body.classList.contains('team');
    const on = team && guest.visible && mode !== 'fly';
    tag.style.display = on ? 'block' : 'none';
    if (!on) return;
    const v = guest.position.clone(); v.y += 2.15; v.project(camera);
    if (v.z > 1) { tag.style.display = 'none'; return; }
    const r = host.getBoundingClientRect();
    tag.style.left = ((v.x + 1) / 2 * r.width) + 'px';
    tag.style.top = ((1 - v.y) / 2 * r.height) + 'px';
  }
  function pose(time, live) {
    let x, y, z, yaw, pitch, w;
    if (time < T_IN) {
      const u = smooth(time / T_IN), p = sample(u), q = sample(Math.min(1, u + .03));
      yaw = Math.atan2(q.x - p.x, q.z - p.z);
      pitch = Math.min(.2, Math.hypot(q.x - p.x, q.z - p.z) * 6);
      x = p.x; y = p.y; z = p.z; w = flightW(); hideGuest();
    } else if (time < T_IN + T_HOVER) {
      const u = smooth((time - T_IN) / T_HOVER), p = sample(1);
      yaw = endYaw * (1 - u); pitch = .04 * (1 - u);
      x = p.x; y = p.y; z = p.z; w = flightW(); hideGuest();
    } else if (time < T_LAND) {
      const u = smooth((time - T_IN - T_HOVER) / T_DOWN), p = sample(1);
      x = p.x; z = p.z; y = p.y + (pad.y - p.y) * u;
      yaw = 0; pitch = -.12 * Math.sin(u * Math.PI);
      w = flightW() + (idleW() - flightW()) * u; hideGuest();
    } else {
      x = pad.x; y = pad.y; z = pad.z; yaw = 0; pitch = 0; w = idleW();
      const u = smooth((time - T_LAND) / T_WALK);
      const px = door.x + (stand.x - door.x) * u, pz = door.z + (stand.z - door.z) * u;
      placeGuest(px, pz, pad.y, Math.atan2(stand.x - door.x, stand.z - door.z));
      legs(Math.sin(u * Math.PI * 4) * .55 * (u < 1 ? 1 : 0));
    }
    const turn = ang(yaw - prevYaw); prevYaw = yaw;
    root.position.set(x, y, z);
    root.rotation.order = 'YXZ';
    root.rotation.set(pitch, yaw, live ? Math.max(-.16, Math.min(.16, -turn * 3)) : 0);
    omega = w;
    window.P7_heli.x = x; window.P7_heli.y = y; window.P7_heli.z = z;
  }
  function parked(withGuest) {
    mode = withGuest ? 'settled' : 'parked';
    root.position.set(pad.x, pad.y, pad.z);
    root.rotation.set(0, 0, 0);
    omega = idleW();
    window.P7_heli.x = pad.x; window.P7_heli.y = pad.y; window.P7_heli.z = pad.z;
    if (withGuest) { placeGuest(stand.x, stand.z, pad.y, Math.atan2(stand.x - door.x, stand.z - door.z)); legs(0); }
    else hideGuest();
  }
  function startFly() { mode = 'fly'; clock = 0; prevYaw = endYaw; pose(0, false); }
  function note(list) {
    if (SHOT || Q.get('heli') === '1' || mode === 'fly') return;
    const row = (list || []).find(r => String(r.id || '').replace(/^home_/, '') === HELI_GUEST.id);
    if (!row || row.fresh !== 'live') { if (seen()) parked(true); return; }
    if (seen()) { parked(true); return; }
    mark(); startFly();
  }
  window.P7_heliNote = note;
  if (SHOT === 'heliair') { pose(T_IN + T_HOVER + T_DOWN * .35, false); mode = 'freeze'; omega = flightW() * .7; }
  else if (SHOT === 'liteheli') { parked(true); mode = 'freeze'; }
  else if (SHOT) { parked(false); mode = 'freeze'; }
  else if (Q.get('heli') === '1') startFly();
  else if (seen()) parked(true);
  else parked(false);
  if (window.P7_heliQueue) note(window.P7_heliQueue);
  return { step(dt, t) {
    if (mode === 'fly') {
      if (dt) { clock += dt; if (clock >= T_END) { parked(true); mode = 'settled'; } else pose(clock, true); }
    } else if (mode === 'settled' && guest.visible && dt) {
      guest.position.y = pad.y + Math.sin(t * 1.5) * .02;
      guest.rotation.z = Math.sin(t * .7) * .025;
      legs(Math.sin(t * 1.2) * .04);
    }
    if (dt && mode !== 'freeze') { spinM += dt * omega; spinT += dt * omega * (econ() ? 2.4 : 3.4); }
    main.rotation.y = spinM; tail.rotation.x = spinT;
    tagAt();
  }, guest };
}
