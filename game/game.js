// Neon Apex GP — 3-lap neon sprint racer (canvas 480x720).
// Race 3 laps: dodge traffic, burn nitro, chain near-miss combos,
// cross the checkered finish line each lap and beat your best time.
const c = document.getElementById('game'), x = c.getContext('2d');
const W = 480, H = 720, lanes = [120, 240, 360];
const LAP_LENGTH = 1200, TOTAL_LAPS = 3;
let state = 'title', lane = 1, px = lanes[1], speed = 0, score = 0, road = 0;
let traffic = [], spawn = 0, nitro = 100, shake = 0, combo = 0;
let pop = 0, popTxt = '', last = 0, keys = {};
let lap = 1, lapDist = 0, raceTime = 0, lapStart = 0, lapTimes = [], totalTime = 0;
let banner = '', bannerT = 0, countT = 0, newBest = false, confetti = [];
let best = +(localStorage.getItem('neonApexBest') || 0);
let bestTime = +(localStorage.getItem('neonApexBestTime') || 0);

function fmt(s) {
  const m = Math.floor(s / 60), sec = s - m * 60;
  return m + ':' + (sec < 10 ? '0' : '') + sec.toFixed(1);
}
function reset() {
  lane = 1; px = lanes[1]; speed = 0; score = 0; traffic = []; spawn = 0.6;
  nitro = 100; shake = 0; combo = 0; pop = 0;
  lap = 1; lapDist = 0; raceTime = 0; lapStart = 0; lapTimes = []; totalTime = 0;
  banner = ''; bannerT = 0; newBest = false; confetti = [];
  countT = 3.2; state = 'count';
}
function rr(a, b, w, h, r) { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); }

function car(cx, cy, col, player) {
  x.save(); x.translate(cx, cy);
  x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 12; x.shadowOffsetY = 8;
  x.fillStyle = col; rr(-28, -48, 56, 96, 16); x.shadowBlur = 0;
  x.fillStyle = 'rgba(255,255,255,.22)'; rr(-20, -34, 40, 24, 8);
  x.fillStyle = '#10182f'; rr(-19, -6, 38, 30, 8);
  x.fillStyle = '#0a0a12';
  [[-32, -34], [24, -34], [-32, 24], [24, 24]].forEach(p => rr(p[0], p[1], 9, 22, 4));
  x.fillStyle = player ? '#ffe45e' : '#ff5964'; rr(-22, -50, 12, 7, 3); rr(10, -50, 12, 7, 3);
  x.fillStyle = '#fff'; rr(-22, 42, 12, 6, 3); rr(10, 42, 12, 6, 3);
  if (player) {
    x.fillStyle = '#fff'; x.font = 'bold 13px Arial'; x.textAlign = 'center';
    x.fillText('APEX', 0, 8);
    x.fillStyle = '#ffd166'; rr(-24, 46, 48, 6, 3);
  }
  x.restore();
}

function grandstand(x0) {
  x.fillStyle = '#141c44'; x.fillRect(x0, 0, 48, H);
  x.fillStyle = '#ff2e88'; x.fillRect(x0, 0, 48, 10);
  const cols = ['#ffd166', '#00e5ff', '#f8f7ff', '#ff5964', '#06d6a0', '#9b5de5'];
  for (let r = 0; r < 52; r++) {
    const yy = ((r * 14 + (road % 14)) % (H + 14)) - 7;
    for (let i = 0; i < 5; i++) {
      x.fillStyle = cols[(r * 7 + i * 3) % cols.length];
      x.fillRect(x0 + 5 + i * 9, yy, 5, 5);
    }
  }
  x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(x0, 0, 48, 3);
}
function floodlights() {
  for (let k = -1; k < 4; k++) {
    const yy = k * 260 + (road % 260);
    for (const px0 of [50, 426]) {
      x.fillStyle = '#39406e'; x.fillRect(px0, yy, 4, 46);
      x.fillStyle = '#fff8d6';
      x.beginPath(); x.arc(px0 + 2, yy - 4, 7, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,248,214,.18)';
      x.beginPath(); x.arc(px0 + 2, yy - 4, 16, 0, 7); x.fill();
    }
  }
}
function finishLineY() {
  if (state === 'title') return 430;
  if (state === 'count') return 515;
  if (state === 'finish') return 600;
  if (state !== 'play') return -999;
  const rem = LAP_LENGTH - lapDist;
  if (rem < 210) return 590 - rem * 2.8;
  if (lapDist < 90) return 590 + lapDist * 2.8;
  return -999;
}
function drawFinishLine() {
  const ly = finishLineY();
  if (ly < -140 || ly > H + 40) return;
  // checkered band across the track
  for (let i = 0; i < 21; i++) for (let j = 0; j < 2; j++) {
    x.fillStyle = (i + j) % 2 ? '#0a0a12' : '#f8f7ff';
    x.fillRect(72 + i * 16, ly - 16 + j * 16, 16, 16);
  }
  // gantry pillars + FINISH banner
  x.fillStyle = '#ffd166'; x.fillRect(60, ly - 112, 12, 128); x.fillRect(408, ly - 112, 12, 128);
  x.fillStyle = '#0d1538'; rr(60, ly - 112, 360, 38, 8);
  x.strokeStyle = '#ff2e88'; x.lineWidth = 3; x.beginPath(); x.roundRect(60, ly - 112, 360, 38, 8); x.stroke();
  for (let i = 0; i < 24; i++) {
    x.fillStyle = i % 2 ? '#0a0a12' : '#f8f7ff';
    x.fillRect(66 + i * 14.6, ly - 112, 14.6, 7);
  }
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '900 26px Arial';
  x.fillText('FINISH', 240, ly - 82);
}
function distanceBoards() {
  if (state !== 'play') return;
  const rem = LAP_LENGTH - lapDist;
  for (const d of [300, 200, 100]) {
    const by = 590 - (rem - d) * 2.8;
    if (by < -30 || by > H + 30) continue;
    x.fillStyle = '#f8f7ff'; rr(410, by - 13, 38, 26, 4);
    x.strokeStyle = '#0a0a12'; x.lineWidth = 2; x.beginPath(); x.roundRect(410, by - 13, 38, 26, 4); x.stroke();
    x.fillStyle = '#0a0a12'; x.textAlign = 'center'; x.font = '900 15px Arial';
    x.fillText(d, 429, by + 5);
  }
}
function bg() {
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#17245e'); g.addColorStop(.45, '#0d1538'); g.addColorStop(1, '#05060f');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#ffd166'; x.beginPath(); x.arc(398, 82, 34, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 45; i++) x.fillRect((i * 97) % W, (i * 61) % 250, 2, 2);
  x.fillStyle = '#121a3d'; x.beginPath();
  x.moveTo(0, 300); x.lineTo(90, 205); x.lineTo(170, 300); x.lineTo(300, 190);
  x.lineTo(480, 300); x.lineTo(480, 720); x.lineTo(0, 720); x.fill();
  // track surface + shoulders
  x.fillStyle = '#1b2347'; x.fillRect(48, 0, 384, H);
  x.fillStyle = '#232b52'; x.fillRect(72, 0, 336, H);
  x.fillStyle = '#2c3566'; x.fillRect(84, 0, 312, H);
  // red/white kerbs
  for (let yy = -72 + (road % 72); yy < H; yy += 36) {
    const on = Math.floor((yy + road) / 36) % 2 === 0;
    x.fillStyle = on ? '#e63946' : '#f8f7ff';
    x.fillRect(58, yy, 14, 36); x.fillRect(408, yy, 14, 36);
  }
  // solid edge lines + dashed lane lines
  x.fillStyle = '#f8f7ff'; x.fillRect(72, 0, 5, H); x.fillRect(403, 0, 5, H);
  for (const lx of [180, 300]) for (let yy = -80 + (road % 80); yy < H; yy += 80) x.fillRect(lx - 4, yy, 8, 42);
  grandstand(0); grandstand(432); floodlights();
  distanceBoards(); drawFinishLine();
}
function hud() {
  x.fillStyle = 'rgba(5,8,25,.78)'; rr(14, 12, 188, 96, 14); rr(278, 12, 188, 96, 14);
  x.textAlign = 'left'; x.fillStyle = '#ffd166'; x.font = 'bold 13px Arial';
  x.fillText('LAP', 28, 36);
  x.fillStyle = '#fff'; x.font = '900 34px Arial';
  x.fillText(lap + '/' + TOTAL_LAPS, 28, 70);
  x.font = 'bold 15px Arial'; x.fillText('TIME ' + fmt(raceTime), 28, 94);
  x.textAlign = 'right'; x.fillStyle = '#ffd166'; x.font = 'bold 13px Arial';
  x.fillText('SPEED', 452, 36);
  x.fillStyle = '#fff'; x.font = '900 30px Arial';
  x.fillText(Math.round(speed * 22) + ' km/h', 452, 70);
  x.font = 'bold 15px Arial'; x.fillText('SCORE ' + Math.floor(score), 452, 94);
  // lap progress bar
  const rem = Math.max(0, Math.ceil(LAP_LENGTH - lapDist));
  x.fillStyle = 'rgba(5,8,25,.78)'; rr(14, 116, 452, 24, 12);
  x.fillStyle = '#26305f'; rr(20, 122, 440, 12, 6);
  const pg = x.createLinearGradient(20, 0, 460, 0);
  pg.addColorStop(0, '#00e5ff'); pg.addColorStop(1, '#ff2e88');
  x.fillStyle = pg; rr(20, 122, 440 * Math.min(1, lapDist / LAP_LENGTH), 12, 6);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 12px Arial';
  x.fillText('LAP ' + lap + ' · ' + rem + 'm TO FINISH', 240, 132);
  // mini checkered flag at the end of the progress bar
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    x.fillStyle = (i + j) % 2 ? '#0a0a12' : '#f8f7ff';
    x.fillRect(436 + i * 5, 120 + j * 5, 5, 5);
  }
  // nitro bar
  x.fillStyle = '#26305f'; rr(14, 148, 452, 13, 7);
  x.fillStyle = '#00e5ff'; rr(14, 148, 452 * nitro / 100, 13, 7);
  x.fillStyle = '#06101f'; x.font = 'bold 10px Arial';
  x.fillText('NITRO' + (combo >= 2 ? '   COMBO x' + combo : ''), 240, 158);
}
function drawBanner() {
  if (bannerT <= 0) return;
  x.save(); x.globalAlpha = Math.min(1, bannerT / 0.4);
  x.fillStyle = 'rgba(5,8,25,.85)'; rr(90, 246, 300, 84, 16);
  for (let i = 0; i < 20; i++) {
    x.fillStyle = i % 2 ? '#0a0a12' : '#f8f7ff';
    x.fillRect(96 + i * 14.4, 252, 14.4, 8);
  }
  x.fillStyle = '#ffd166'; x.textAlign = 'center'; x.font = '900 42px Arial';
  x.fillText(banner, 240, 308);
  x.restore();
}
function title() {
  bg(); car(240, 505, '#ff2e88', true);
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 54px Arial';
  x.fillText('NEON APEX', 240, 160);
  x.fillStyle = '#00e5ff'; x.font = '900 52px Arial';
  x.fillText('GRAND PRIX', 240, 214);
  x.fillStyle = '#ffd166'; x.font = 'bold 20px Arial';
  x.fillText('3-LAP SPRINT · 3.6 KM', 240, 250);
  x.fillStyle = 'rgba(255,255,255,.92)'; x.font = '17px Arial';
  x.fillText('Dodge traffic. Burn nitro.', 240, 264);
  x.fillText('← → or tap buttons to change lanes', 240, 288);
  x.fillText('Hold ↑ / NITRO for boost', 240, 312);
  x.fillStyle = '#ff2e88'; rr(140, 364, 200, 56, 28);
  x.fillStyle = '#fff'; x.font = '900 24px Arial'; x.fillText('START RACE', 240, 400);
  x.font = 'bold 16px Arial';
  x.fillText('Best score: ' + best + (bestTime ? '   Best time: ' + fmt(bestTime) : ''), 240, 660);
}
function over() {
  bg(); traffic.forEach(t => car(t.x, t.y, t.col, false)); car(px, 590, '#ff2e88', true);
  x.fillStyle = 'rgba(3,5,18,.8)'; x.fillRect(0, 0, W, H);
  x.textAlign = 'center'; x.fillStyle = '#ff5964'; x.font = '900 48px Arial';
  x.fillText('CRASHED', 240, 240);
  x.fillStyle = '#fff'; x.font = 'bold 22px Arial';
  x.fillText('Reached LAP ' + lap + '/' + TOTAL_LAPS, 240, 292);
  x.fillText('Score ' + Math.floor(score) + ' · Time ' + fmt(raceTime), 240, 326);
  x.font = '18px Arial'; x.fillText('Best score ' + best, 240, 358);
  x.fillStyle = '#00e5ff'; rr(130, 398, 220, 56, 28);
  x.fillStyle = '#06101f'; x.font = '900 22px Arial'; x.fillText('RACE AGAIN', 240, 434);
}
function finishScreen() {
  bg(); car(140, 555, '#ff2e88', true);
  for (const p of confetti) { x.fillStyle = p.col; x.fillRect(p.x, p.y, 7, 10); }
  x.fillStyle = 'rgba(3,5,18,.82)'; rr(50, 120, 380, 350, 20);
  for (let i = 0; i < 24; i++) {
    x.fillStyle = i % 2 ? '#0a0a12' : '#f8f7ff';
    x.fillRect(58 + i * 15.2, 132, 15.2, 10);
  }
  x.textAlign = 'center'; x.fillStyle = '#ffd166'; x.font = '900 54px Arial';
  x.fillText('FINISH!', 240, 200);
  x.fillStyle = '#fff'; x.font = '900 28px Arial';
  x.fillText('TOTAL TIME ' + fmt(totalTime), 240, 248);
  x.font = 'bold 19px Arial';
  lapTimes.forEach((t, i) => x.fillText('LAP ' + (i + 1) + '  ' + fmt(t), 240, 292 + i * 30));
  x.fillText('SCORE ' + Math.floor(score), 240, 398);
  x.fillStyle = newBest ? '#06d6a0' : '#fff'; x.font = 'bold 19px Arial';
  x.fillText((newBest ? 'NEW BEST TIME ' : 'BEST TIME ') + fmt(bestTime), 240, 430);
  x.fillStyle = '#ff2e88'; rr(130, 624, 220, 56, 28);
  x.fillStyle = '#fff'; x.font = '900 22px Arial'; x.fillText('RACE AGAIN', 240, 660);
}
function finishRace() {
  totalTime = raceTime; state = 'finish';
  score += 1000 + Math.max(0, 2400 - Math.floor(totalTime) * 12);
  newBest = !bestTime || totalTime < bestTime;
  if (newBest) { bestTime = totalTime; localStorage.setItem('neonApexBestTime', bestTime); }
  best = Math.max(best, Math.floor(score)); localStorage.setItem('neonApexBest', best);
  const cols = ['#ffd166', '#00e5ff', '#ff2e88', '#06d6a0', '#f8f7ff'];
  for (let i = 0; i < 90; i++) confetti.push({
    x: Math.random() * W, y: -20 - Math.random() * 300,
    vx: (Math.random() - .5) * 40, vy: 90 + Math.random() * 140,
    col: cols[i % cols.length]
  });
}
function completeLap() {
  lapTimes.push(raceTime - lapStart); lapStart = raceTime;
  if (lap >= TOTAL_LAPS) { finishRace(); return; }
  lap++; lapDist -= LAP_LENGTH; score += 500;
  banner = lap === TOTAL_LAPS ? 'FINAL LAP' : 'LAP ' + lap; bannerT = 2.4;
  pop = 1.4; popTxt = 'LAP TIME ' + fmt(lapTimes[lapTimes.length - 1]) + '  +500';
}
function step(dt) {
  if (bannerT > 0) bannerT -= dt;
  if (state === 'count') {
    countT -= dt; px += (lanes[lane] - px) * Math.min(1, dt * 12);
    if (countT <= 0) { state = 'play'; banner = 'GO!'; bannerT = 1.2; }
    return;
  }
  if (state === 'finish') {
    for (const p of confetti) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > H + 20) p.y = -20; }
    return;
  }
  if (state !== 'play') return;
  raceTime += dt;
  const boost = (keys.ArrowUp || keys.nitro) && nitro > 0;
  if (boost) { speed = Math.min(13, speed + dt * 4); nitro = Math.max(0, nitro - dt * 32); }
  else { speed += (9.5 - speed) * Math.min(1, dt * 0.9); nitro = Math.min(100, nitro + dt * 7); }
  px += (lanes[lane] - px) * Math.min(1, dt * 12);
  road += speed * dt * 60;
  lapDist += speed * 22 / 3.6 * dt;
  score += speed * dt * 10;
  spawn -= dt;
  if (spawn <= 0) {
    spawn = Math.max(.7, 1.25 - speed * .045);
    // fairness: only spawn if at least one lane stays free of upper-track cars,
    // so a survivable line always exists (no three-lane walls)
    const freeLanes = [0, 1, 2].filter(i => !traffic.some(t => t.lane === i && t.y < 320));
    if (freeLanes.length >= 2) {
      const l = freeLanes[Math.floor(Math.random() * freeLanes.length)];
      traffic.push({
        lane: l, x: lanes[l], y: -70,
        col: ['#00b4d8', '#ffd166', '#06d6a0', '#9b5de5', '#f15bb5'][Math.floor(Math.random() * 5)],
        v: 2 + Math.random() * 1.4
      });
    }
  }
  traffic.forEach(t => t.y += (speed - t.v) * dt * 58);
  traffic = traffic.filter(t => t.y < 800);
  for (const t of traffic) {
    if (!t.passed && t.y > 640) {
      t.passed = true;
      if (Math.abs(t.x - px) < 135) {
        combo++; const bonus = 25 * combo; score += bonus;
        pop = 1; popTxt = 'NEAR MISS +' + bonus + '  x' + combo;
      } else combo = 0;
    }
    if (Math.abs(t.x - px) < 48 && Math.abs(t.y - 590) < 82) {
      state = 'over'; shake = 18;
      best = Math.max(best, Math.floor(score)); localStorage.setItem('neonApexBest', best);
    }
  }
  if (pop > 0) pop -= dt;
  if (lapDist >= LAP_LENGTH && state === 'play') completeLap();
}
function draw() {
  x.save();
  if (shake > 0) { x.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake--; }
  if (state === 'title') title();
  else if (state === 'over') over();
  else if (state === 'finish') finishScreen();
  else {
    bg();
    traffic.forEach(t => car(t.x, t.y, t.col, false));
    if (state === 'play' && (keys.ArrowUp || keys.nitro) && nitro > 0) {
      x.fillStyle = 'rgba(0,229,255,.75)'; x.beginPath();
      x.moveTo(px - 16, 642); x.lineTo(px, 690 + Math.random() * 24); x.lineTo(px + 16, 642); x.fill();
    }
    car(px, 590, '#ff2e88', true);
    hud();
    if (pop > 0) {
      x.globalAlpha = Math.min(1, pop); x.fillStyle = '#ffd166'; x.textAlign = 'center';
      x.font = '900 25px Arial'; x.fillText(popTxt, 240, 196 - (1 - pop) * 26); x.globalAlpha = 1;
    }
    if (state === 'count') {
      // start lights: red lamps fill as the countdown runs down
      const lit = Math.max(1, Math.min(3, 4 - Math.ceil(countT)));
      x.fillStyle = 'rgba(5,8,25,.85)'; rr(180, 196, 120, 44, 12);
      for (let i = 0; i < 3; i++) {
        x.fillStyle = i < lit ? '#ff2e4d' : '#3a4066';
        x.beginPath(); x.arc(208 + i * 32, 218, 11, 0, 7); x.fill();
      }
      x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '900 96px Arial';
      x.fillText(Math.max(1, Math.ceil(countT)), 240, 330);
      x.font = 'bold 20px Arial'; x.fillText('LAP 1/' + TOTAL_LAPS + ' — GET READY', 240, 372);
    }
    if (state === 'play' && (keys.ArrowUp || keys.nitro) && nitro > 0) {
      // nitro speed streaks along the track edges
      x.strokeStyle = 'rgba(0,229,255,.5)'; x.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const sx = i % 2 ? 84 + (i * 13) % 20 : 376 + (i * 17) % 20;
        const sy = ((i * 137 + road * 3) % H);
        x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx, sy + 46); x.stroke();
      }
    }
    drawBanner();
  }
  x.restore();
}
function loop(ts) {
  const dt = Math.min(.033, (ts - last) / 1000 || .016); last = ts;
  step(dt); draw(); requestAnimationFrame(loop);
}
function move(d) { if (state === 'play' || state === 'count') lane = Math.max(0, Math.min(2, lane + d)); }
addEventListener('keydown', e => {
  keys[e.key] = true;
  if (e.key === 'ArrowLeft') move(-1);
  if (e.key === 'ArrowRight') move(1);
  if ((e.key === ' ' || e.key === 'Enter') && state !== 'play' && state !== 'count') reset();
});
addEventListener('keyup', e => keys[e.key] = false);
c.addEventListener('pointerdown', e => {
  if (state !== 'play' && state !== 'count') { reset(); return; }
  const r = c.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * W;
  move(mx < W / 2 ? -1 : 1);
});
const bind = (id, fn, up) => {
  const el = document.getElementById(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); fn(); });
  if (up) el.addEventListener('pointerup', up);
};
bind('left', () => move(-1)); bind('right', () => move(1));
bind('nitro', () => keys.nitro = true, () => keys.nitro = false);

// Read-only state view for automated playtesting (no state is written through it).
window.__neon = {
  get state() { return state; }, get lap() { return lap; },
  get lapDist() { return lapDist; }, get raceTime() { return raceTime; },
  get lane() { return lane; }, get px() { return px; }, get speed() { return speed; },
  get score() { return score; }, get traffic() { return traffic; },
  get finishLineY() { return finishLineY(); }, LAP_LENGTH, TOTAL_LAPS
};
requestAnimationFrame(loop);
