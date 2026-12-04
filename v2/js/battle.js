// 戰鬥：一局 Survivors 式出征
(function () {
  const C = window.Content, A = window.Assets;
  const RUN_TIME = 300;     // 5 分鐘：最後首領
  const MID_TIME = 150;     // 2 分半：中首領
  const ELITE_EVERY = 55;
  const FIELD_CAP = 8;
  const FX_ANCHOR = {
    fx_magic4c: 'bottom', fx_magic4cexp: 'bottom', fx_lightexp: 'bottom', fx_thunder_bolt: 'bottom',
    fx_yeonoksul: 'bottom', fx_head_of_dragon: 'bottom', fx_magic6cstick: 'bottom', fx_thornpain: 'bottom',
    fx_lightning_strike_explosion: 'bottom',
  };

  const rnd = (a, b) => a + Math.random() * (b - a);
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  class Battle {
    constructor(canvas, ui, opts) {
      this.cv = canvas; this.ctx = canvas.getContext('2d');
      this.ui = ui; this.opts = opts;
      this.zone = opts.zone; this.plan = opts.plan;
      this.t = 0; this.paused = false; this.over = false;
      this.allies = []; this.enemies = []; this.shots = []; this.fx = []; this.gems = []; this.texts = [];
      this.kills = 0; this.silver = 0; this.xp = 0; this.level = 1; this.next = 8;
      this.captured = [];
      this.mods = { atk: 1, aspd: 1, hp: 1, speed: 1, cd: 1, pickup: 110, skill: 1, armor: 0, range: 1 };
      this.form = null; this.formLv = 0;
      this.spawnAcc = 0; this.nextElite = ELITE_EVERY; this.midDone = false; this.bossSpawned = false;
      this.keys = {}; this.touch = null;
      this.pool = this.zone.reg.filter(m => C.MON_ART[m.id] && A.atlas(C.MON_ART[m.id]));
      this.bench = opts.roster.slice(); // 出戰名單（未上場）
      const first = this.bench.splice(0, Math.min(2, this.bench.length));
      first.forEach((r, i) => this.addAlly(r, i === 0));
      this.cam = { x: this.leader.x, y: this.leader.y };
      this.bindInput();
    }

    get leader() { return this.allies.find(a => a.leader); }

    addAlly(r, leader = false, clone = null) {
      const st = C.mercStats(r.id, r.lv);
      const key = C.MERC_ART[r.id];
      const L = this.leader;
      const a = {
        side: 'ally', r, id: r.id, key, leader, name: C.merc(r.id).zh,
        x: L ? L.x + rnd(-60, 60) : 0, y: L ? L.y + rnd(-60, 60) : 0,
        dir: 0, st, maxhp: st.hp, hp: st.hp, cd: rnd(0, .5), anim: 'idle', animT: 0, attackT: -9,
        skillCd: {}, skillMul: 1, slot: this.allies.length, dead: false, clone,
        heal: C.HEALERS[r.id] || null, healCd: 2, flash: 0,
      };
      if (clone) { a.maxhp = a.hp = st.hp * .6; a.cloneT = clone; a.alpha = .65; }
      a.maxhp *= this.mods.hp; a.hp = a.maxhp;
      for (const s of st.skills) a.skillCd[s] = rnd(1, 3);
      this.allies.push(a);
      if (!clone) this.say(a.x, a.y - 90, leader ? '' : '加入：' + a.name, '#ffe9a8');
      return a;
    }

    bindInput() {
      this.onKey = e => {
        const down = e.type === 'keydown';
        const k = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { this.keys[k] = down; e.preventDefault(); }
        if (down && (k === 'escape' || k === 'p')) this.ui.togglePause();
      };
      addEventListener('keydown', this.onKey); addEventListener('keyup', this.onKey);
      const pt = e => { const r = this.cv.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return { x: p.clientX - r.left, y: p.clientY - r.top }; };
      this.onDown = e => { if (this.paused) return; const p = pt(e); this.touch = { ox: p.x, oy: p.y, x: p.x, y: p.y }; };
      this.onMove = e => { if (!this.touch) return; const p = pt(e); this.touch.x = p.x; this.touch.y = p.y; if (e.cancelable) e.preventDefault(); };
      this.onUp = () => { this.touch = null; };
      this.cv.addEventListener('pointerdown', this.onDown);
      addEventListener('pointermove', this.onMove, { passive: false });
      addEventListener('pointerup', this.onUp); addEventListener('pointercancel', this.onUp);
    }
    destroy() {
      removeEventListener('keydown', this.onKey); removeEventListener('keyup', this.onKey);
      this.cv.removeEventListener('pointerdown', this.onDown);
      removeEventListener('pointermove', this.onMove); removeEventListener('pointerup', this.onUp); removeEventListener('pointercancel', this.onUp);
    }

    input() {
      let x = 0, y = 0; const k = this.keys;
      if (k.a || k.arrowleft) x -= 1; if (k.d || k.arrowright) x += 1;
      if (k.w || k.arrowup) y -= 1; if (k.s || k.arrowdown) y += 1;
      if (this.touch) {
        const dx = this.touch.x - this.touch.ox, dy = this.touch.y - this.touch.oy, d = Math.hypot(dx, dy);
        if (d > 8) { x = dx / Math.max(d, 50); y = dy / Math.max(d, 50); }
      }
      const d = Math.hypot(x, y);
      return d > 1 ? { x: x / d, y: y / d } : { x, y };
    }

    // ---------- 更新 ----------
    update(dt) {
      if (this.paused || this.over) return;
      this.t += dt;
      this.director(dt);
      this.updateAllies(dt);
      this.updateEnemies(dt);
      this.updateShots(dt);
      this.updateFx(dt);
      this.updateGems(dt);
      for (const t of this.texts) { t.t += dt; t.y -= 28 * dt; }
      this.texts = this.texts.filter(t => t.t < 1.1);
      const L = this.leader;
      if (L) { this.cam.x += (L.x - this.cam.x) * Math.min(1, dt * 8); this.cam.y += (L.y - this.cam.y) * Math.min(1, dt * 8); }
      if (!L || L.dead) { this.fallen = true; this.finish(false); }
    }

    director(dt) {
      const t = this.t, z = this.opts.zoneIndex;
      const rate = (0.7 + t / 45) * (1 + z * .3);
      this.spawnAcc += dt * rate;
      const cap = 70 + t / 3;
      while (this.spawnAcc >= 1) {
        this.spawnAcc -= 1;
        if (this.enemies.length < cap) this.spawn(this.pickMonster());
      }
      if (t >= this.nextElite) { this.nextElite += ELITE_EVERY; this.spawn(this.pickMonster(), { elite: true }); }
      if (!this.midDone && t >= MID_TIME) { this.midDone = true; this.spawnBoss(this.plan.mid, false); }
      if (!this.bossSpawned && t >= RUN_TIME) { this.bossSpawned = true; this.spawnBoss(this.plan.boss, true); }
    }
    pickMonster() {
      // 越後期越多強怪
      const n = this.pool.length, w = this.pool.map((m, i) => 1 + (i / Math.max(1, n - 1)) * this.t / 60);
      let r = Math.random() * w.reduce((a, b) => a + b, 0);
      for (let i = 0; i < n; i++) { r -= w[i]; if (r <= 0) return this.pool[i]; }
      return this.pool[n - 1];
    }
    spawnPoint() {
      const ang = rnd(0, Math.PI * 2), R = Math.hypot(this.cv.width, this.cv.height) / (2 * this.zoom) + 60;
      return { x: this.cam.x + Math.cos(ang) * R, y: this.cam.y + Math.sin(ang) * R };
    }
    spawn(m, o = {}) {
      if (!m) return;
      const p = this.spawnPoint(), key = C.MON_ART[m.id];
      const growth = 1 + this.t / 150 + (this.t / 300) ** 2;
      const zoneMul = [0.9, 1.3][this.opts.zoneIndex] || 1.6;
      let hp = m.hp * zoneMul * growth, sc = 1;
      if (o.elite) { hp *= 14; sc = 1.35; }
      const e = {
        side: 'enemy', m, key, x: p.x, y: p.y, dir: 0, hp, maxhp: hp, atk: m.atk * (o.elite ? 2 : 1) * (1 + this.t / 240),
        speed: (m.move === '空中' ? 70 : 58) * rnd(.9, 1.15) * (o.elite ? .9 : 1), cd: 0, stun: 0, scale: sc,
        animT: rnd(0, 2), anim: 'move', attackT: -9, elite: !!o.elite, boss: o.boss || 0, exp: m.exp * (o.elite ? 8 : 1), dots: [], flash: 0, r: 22 * sc,
      };
      this.enemies.push(e);
      return e;
    }
    spawnBoss(id, final) {
      const m = C.monster(id);
      if (!m || !C.MON_ART[id]) { if (final) this.finish(true); return; }
      const e = this.spawn(m);
      const hp = final ? [3200, 7000][this.opts.zoneIndex] || 9000 : [1400, 2600][this.opts.zoneIndex] || 3000;
      const at = A.atlas(e.key), tall = at ? Math.max(40, at.ay - at.top) : 100;
      Object.assign(e, { hp, maxhp: hp, atk: Math.max(m.atk, 12) * (final ? 1.6 : 1.2), boss: final ? 2 : 1, scale: clamp(150 / tall, .9, 1.8), speed: 52, exp: m.exp * 6 + 60 });
      e.r = 34;
      this.bossRef = e;
      this.ui.banner((final ? '地圖首領 ' : '中首領 ') + m.zh + ' 出現！');
    }

    nearestEnemy(a, range) {
      let best = null, bd = range * range;
      for (const e of this.enemies) { if (e.dead) continue; const d = dist2(a, e); if (d < bd) { bd = d; best = e; } }
      return best;
    }
    farthestEnemy(a, range) {
      let best = null, bd = -1, r2 = range * range;
      for (const e of this.enemies) { if (e.dead) continue; const d = dist2(a, e); if (d < r2 && d > bd) { bd = d; best = e; } }
      return best;
    }
    densest(a, range, radius) {
      let best = null, bc = 0, r2 = range * range, rr = radius * radius;
      const list = this.enemies.filter(e => !e.dead && dist2(a, e) < r2);
      for (let i = 0; i < list.length; i += Math.max(1, Math.floor(list.length / 24))) {
        const c = list[i]; let n = 0;
        for (const e of list) if (dist2(c, e) < rr) n++;
        if (n > bc) { bc = n; best = c; }
      }
      return best;
    }

    updateAllies(dt) {
      const L = this.leader, mv = this.input();
      const live = this.allies.filter(a => !a.dead);
      live.forEach((a, i) => { a.slot = i; });
      for (const a of this.allies) {
        a.animT += dt; a.flash = Math.max(0, a.flash - dt);
        if (a.dead) { a.deadT += dt; continue; }
        if (a.cloneT != null) { a.cloneT -= dt; if (a.cloneT <= 0) { a.dead = true; a.deadT = 1; continue; } }
        const speed = a.st.speed * this.mods.speed;
        let vx = 0, vy = 0;
        const range = a.st.range * this.mods.range;
        const target = this.nearestEnemy(a, a.st.ranged ? range : 220);
        if (a.leader) { vx = mv.x * speed; vy = mv.y * speed; }
        else {
          // 跟隨陣型：圍住主將
          const n = live.length - 1, k = a.slot - 1;
          const ang = (k / Math.max(1, n)) * Math.PI * 2 + Math.PI / 2;
          const R = 85 + n * 9;
          let gx = L.x + Math.cos(ang) * R, gy = L.y + Math.sin(ang) * R * .7;
          if (target && !a.st.ranged && dist2(target, L) < 260 * 260) { gx = target.x; gy = target.y; }
          const dx = gx - a.x, dy = gy - a.y, d = Math.hypot(dx, dy);
          const stop = target && !a.st.ranged && dist2(a, target) < (a.st.range * .8) ** 2;
          if (d > 10 && !stop) { const s = Math.min(speed * (d > 200 ? 1.6 : 1), d / dt); vx = dx / d * s; vy = dy / d * s; }
        }
        // 分開重疊
        for (const b of live) if (b !== a) { const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d < 30 && d > 0) { vx += dx / d * 40; vy += dy / d * 40; } }
        a.x += vx * dt; a.y += vy * dt;
        const moving = Math.hypot(vx, vy) > 12;
        if (moving && a.animT - a.attackT > .45) a.dir = A.dirFromVector(vx, vy);
        // 普攻
        a.cd -= dt * this.mods.aspd * a.st.aspd;
        const inRange = target && dist2(a, target) <= (range + target.r) ** 2;
        if (inRange && a.cd <= 0) { this.attack(a, target); a.cd = 0.85; }
        const attacking = a.animT - a.attackT < .5;
        a.anim = attacking ? 'attack' : moving ? 'move' : 'idle';
        // 技能
        for (const s in a.skillCd) {
          a.skillCd[s] -= dt;
          if (a.skillCd[s] <= 0 && this.cast(a, s)) a.skillCd[s] = C.SKILLS[s].cd * this.mods.cd;
        }
        if (a.heal) {
          a.healCd -= dt;
          const hurt = live.filter(b => b.hp < b.maxhp * .85).sort((p, q) => p.hp / p.maxhp - q.hp / q.maxhp)[0];
          if (hurt && a.healCd <= 0) {
            a.healCd = a.heal.cd * this.mods.cd;
            const v = hurt.maxhp * a.heal.amount * this.mods.skill;
            hurt.hp = Math.min(hurt.maxhp, hurt.hp + v);
            this.addFx('fx_heal', hurt.x, hurt.y - 50, { scale: 1.6, follow: hurt, oy: -50 });
            this.say(hurt.x, hurt.y - 70, '+' + Math.round(v), '#8dff9a');
            a.attackT = a.animT; a.dir = A.dirFromVector(hurt.x - a.x, hurt.y - a.y + .01);
          }
        }
      }
    }

    attack(a, e) {
      a.attackT = a.animT; a.dir = A.dirFromVector(e.x - a.x, e.y - a.y);
      const dmg = a.st.atk * this.mods.atk * (1 + (this.level - 1) * .06) * rnd(.85, 1.15);
      if (a.st.ranged) {
        const d = Math.hypot(e.x - a.x, e.y - a.y) || 1, sp = a.st.ranged === 'arrow' ? 560 : 420;
        this.shots.push({ kind: a.st.ranged, x: a.x, y: a.y - 40, tx: e, vx: (e.x - a.x) / d * sp, vy: (e.y - a.y) / d * sp, dmg, src: a, life: 1.4, delay: .18 });
      } else {
        // 近戰：打中目標同佢身邊最多兩隻
        this.later(.18, () => {
          const near = this.enemies.filter(o => !o.dead && o !== e && dist2(o, e) < 55 * 55).slice(0, 2);
          if (!e.dead) this.hit(e, dmg, a);
          for (const o of near) this.hit(o, dmg * .6, a);
        });
      }
    }

    cast(a, name) {
      const S = C.SKILLS[name], mul = a.st.atk * this.mods.atk * this.mods.skill * a.skillMul * (1 + (this.level - 1) * .06);
      const range = (S.range || 300) * this.mods.range;
      if (S.kind === 'clone') {
        if (this.allies.filter(x => !x.dead).length >= FIELD_CAP + 2) return false;
        if (!this.nearestEnemy(a, 300)) return false;
        const c = this.addAlly(a.r, false, S.dur); c.x = a.x + 30; c.y = a.y + 10; c.skillCd = {};
        this.say(a.x, a.y - 90, '分身術', '#d8b4ff');
        return true;
      }
      if (S.kind === 'near') {
        if (!this.nearestEnemy(a, S.radius)) return false;
        for (let i = 0; i < S.count; i++) {
          const ang = i / S.count * Math.PI * 2, x = a.x + Math.cos(ang) * S.radius * .6, y = a.y + Math.sin(ang) * S.radius * .45;
          this.later(i * .06, () => { this.addFx(S.fx, x, y); this.aoe(x, y, 70, mul * S.mult, a); });
        }
      } else if (S.kind === 'line') {
        const e = this.farthestEnemy(a, range); if (!e) return false;
        const d = Math.hypot(e.x - a.x, e.y - a.y), ux = (e.x - a.x) / d, uy = (e.y - a.y) / d, n = Math.max(3, Math.floor(d / 48));
        const hitSet = new Set();
        for (let i = 1; i <= n; i++) {
          const x = a.x + ux * d * i / n, y = a.y + uy * d * i / n;
          this.later(i * .07, () => { this.addFx(i === n ? S.hit : S.fx, x, y); this.aoe(x, y, 46, mul * S.mult, a, hitSet); });
        }
        a.dir = A.dirFromVector(ux, uy);
      } else if (S.kind === 'rain') {
        const c = this.densest(a, range, S.radius); if (!c) return false;
        for (let i = 0; i < S.count; i++) {
          const x = c.x + rnd(-S.radius, S.radius), y = c.y + rnd(-S.radius, S.radius) * .7;
          this.later(i * .08, () => { this.addFx(S.fx, x, y, { scale: 1.3 }); this.aoe(x, y, 48, mul * S.mult, a); });
        }
      } else if (S.kind === 'area') {
        const e = this.densest(a, range, S.radius) || this.nearestEnemy(a, range); if (!e) return false;
        const x = e.x, y = e.y;
        this.addFx(S.fx, x, y, { scale: 1.2 }); this.later(.15, () => this.aoe(x, y, S.radius, mul * S.mult, a));
      } else if (S.kind === 'storm') {
        const c = this.densest(a, range, S.radius); if (!c) return false;
        for (let i = 0; i < S.count; i++) {
          const x = c.x + rnd(-S.radius, S.radius), y = c.y + rnd(-S.radius, S.radius) * .7;
          this.later(i * .12, () => {
            this.addFx(S.fx, x, y, { frames: [Math.floor(rnd(0, 9)) * 11, 11] });
            this.later(.25, () => { this.addFx(S.hit, x, y, { center: true }); this.aoe(x, y, 60, mul * S.mult, a); });
          });
        }
      } else if (S.kind === 'bind') {
        const c = this.densest(a, range, S.radius); if (!c) return false;
        const x = c.x, y = c.y, d = Math.hypot(x - a.x, y - a.y) || 1;
        this.shots.push({ kind: 'fx', fx: S.fx, x: a.x, y: a.y - 40, vx: (x - a.x) / d * 380, vy: (y - a.y) / d * 380, life: d / 380, dmg: 0, onEnd: (sx, sy) => {
          this.addFx(S.floor, x, y, { scale: 2.2, dur: .8 });
          for (const e of this.enemies) if (!e.dead && dist2(e, { x, y }) < S.radius ** 2) {
            e.stun = Math.max(e.stun, e.boss ? S.stun * .3 : S.stun);
            this.addFx(S.stick, e.x, e.y, { follow: e, dur: e.stun, loop: true });
            this.hit(e, mul * S.mult, a);
          }
        } });
      } else if (S.kind === 'dot') {
        const c = this.densest(a, range, S.radius); if (!c) return false;
        const x = c.x, y = c.y;
        this.addFx(S.fx, x, y, { dur: S.dur, loop: true, scale: S.scale || 1, center: !FX_ANCHOR[S.fx] });
        if (S.top) this.addFx(S.top, x, y + 10, { scale: .9 });
        for (let k = 0; k * S.tick < S.dur; k++) this.later(k * S.tick + .1, () => this.aoe(x, y, S.radius, mul * S.mult, a));
      } else if (S.kind === 'thorn') {
        const e = this.farthestEnemy(a, range); if (!e) return false;
        this.addFx(S.fx, e.x, e.y, { follow: e, dur: S.dur, loop: true, scale: S.scale });
        for (let k = 0; k * S.tick < S.dur; k++) this.later(k * S.tick, () => { if (!e.dead) this.hit(e, mul * S.mult, a); });
      }
      a.attackT = a.animT;
      this.say(a.x, a.y - 100, name, '#9fd3ff');
      return true;
    }

    later(sec, fn) { (this.timers || (this.timers = [])).push({ t: this.t + sec, fn }); }

    aoe(x, y, r, dmg, src, once) {
      for (const e of this.enemies) {
        if (e.dead) continue;
        if ((e.x - x) ** 2 + ((e.y - y) / .75) ** 2 < (r + e.r) ** 2) {
          if (once) { if (once.has(e)) continue; once.add(e); }
          this.hit(e, dmg * rnd(.9, 1.1), src);
        }
      }
    }

    hit(e, dmg, src) {
      if (e.dead) return;
      dmg = Math.max(1, dmg);
      e.hp -= dmg; e.flash = .12;
      this.say(e.x + rnd(-10, 10), e.y - 60 * e.scale, Math.round(dmg), src && src.leader ? '#fff3c4' : '#ffffff', true);
      if (e.hp <= 0) this.kill(e);
    }

    kill(e) {
      e.dead = true; e.deadT = 0; this.kills++;
      const v = e.exp * (e.boss ? 1 : 1);
      this.gems.push({ x: e.x, y: e.y, v, big: e.elite || e.boss });
      if (Math.random() < .18 || e.elite || e.boss) this.gems.push({ x: e.x + rnd(-14, 14), y: e.y + rnd(-8, 8), silver: Math.round((e.m.hp / 2 + 3) * (e.boss ? 40 : e.elite ? 10 : 1)) });
      // 收服：同名怪物傭兵
      const gu = 'gu' + e.m.id.slice(2);
      if (C.merc(gu) && C.hasArt(gu) && Math.random() < (e.elite ? .25 : .006)) {
        this.captured.push(gu);
        this.say(e.x, e.y - 80, '收服 ' + C.merc(gu).zh + '！', '#ffcf6b');
      }
      if (e.elite) this.ui.offer('chest');
      if (e.boss === 2) { this.later(1.2, () => this.finish(true)); }
      if (e === this.bossRef && e.boss === 1) this.bossRef = null;
    }

    updateEnemies(dt) {
      const live = this.allies.filter(a => !a.dead);
      for (const e of this.enemies) {
        e.animT += dt; e.flash = Math.max(0, e.flash - dt);
        if (e.dead) { e.deadT += dt; continue; }
        e.stun = Math.max(0, e.stun - dt);
        if (e.stun > 0) continue;
        let tgt = null, bd = Infinity;
        for (const a of live) { const d = dist2(a, e) * (a.leader ? .8 : 1); if (d < bd) { bd = d; tgt = a; } }
        if (!tgt) continue;
        const dx = tgt.x - e.x, dy = tgt.y - e.y, d = Math.hypot(dx, dy) || 1;
        const reach = e.r + 22;
        if (d > reach) {
          e.x += dx / d * e.speed * dt; e.y += dy / d * e.speed * dt;
          e.dir = A.dirFromVector(dx, dy);
          if (e.animT - e.attackT > .6) e.anim = 'move';
        } else {
          e.cd -= dt;
          if (e.cd <= 0) {
            e.cd = 1.3; e.attackT = e.animT; e.anim = 'attack'; e.dir = A.dirFromVector(dx, dy);
            const dmg = e.atk * 1.4 * (1 - this.mods.armor) * 100 / (100 + tgt.st.def);
            this.later(.25, () => { if (!e.dead && !tgt.dead) this.hurt(tgt, dmg); });
          }
        }
      }
      // 怪物之間分開（格網）
      const cell = 48, grid = new Map();
      for (const e of this.enemies) { if (e.dead) continue; const k = Math.floor(e.x / cell) + ',' + Math.floor(e.y / cell); (grid.get(k) || grid.set(k, []).get(k)).push(e); }
      for (const a of this.enemies) {
        if (a.dead) continue;
        const cx = Math.floor(a.x / cell), cy = Math.floor(a.y / cell);
        for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) {
          const list = grid.get((cx + ix) + ',' + (cy + iy)); if (!list) continue;
          for (const b of list) {
            if (b === a) continue;
            const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || .1, m = (a.r + b.r) * .75;
            if (d < m) { const p = (m - d) / 2 / d * (b.boss ? 2 : 1) * (a.boss ? 0 : 1); a.x += dx * p; a.y += dy * p; }
          }
        }
      }
      this.enemies = this.enemies.filter(e => !e.dead || e.deadT < .5);
      // 太遠嘅怪搬返近啲
      const R = Math.hypot(this.cv.width, this.cv.height) / this.zoom + 200;
      for (const e of this.enemies) if (!e.boss && dist2(e, this.cam) > R * R) { const p = this.spawnPoint(); e.x = p.x; e.y = p.y; }
      // 定時事件
      if (this.timers) {
        const due = this.timers.filter(x => x.t <= this.t);
        this.timers = this.timers.filter(x => x.t > this.t);
        for (const x of due) x.fn();
      }
    }

    hurt(a, dmg) {
      if (a.dead) return;
      a.hp -= dmg; a.flash = .15;
      this.say(a.x, a.y - 70, Math.round(dmg), '#ff7b6b', true);
      if (a.hp <= 0) { a.hp = 0; a.dead = true; a.deadT = 0; if (!a.leader && !a.cloneT) this.say(a.x, a.y - 90, a.name + ' 倒下', '#ff9d8f'); }
    }

    updateShots(dt) {
      for (const s of this.shots) {
        if (s.delay > 0) { s.delay -= dt; continue; }
        s.life -= dt;
        if (s.tx && !s.tx.dead) { // 追蹤目標
          const dx = s.tx.x - s.x, dy = s.tx.y - 40 - s.y, d = Math.hypot(dx, dy) || 1, sp = Math.hypot(s.vx, s.vy);
          s.vx = dx / d * sp; s.vy = dy / d * sp;
          if (d < 20) { this.hit(s.tx, s.dmg, s.src); s.life = 0; if (s.kind === 'needle') this.addFx('fx_needleattack', s.tx.x, s.tx.y - 30, { center: true, scale: .8 }); }
        }
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.life <= 0 && s.onEnd) { s.onEnd(s.x, s.y); s.onEnd = null; }
      }
      this.shots = this.shots.filter(s => s.life > 0);
    }

    addFx(key, x, y, o = {}) {
      const a = A.atlas(key); if (!a) return;
      const fr = o.frames || [0, a.f.length];
      const fps = 18;
      this.fx.push({ key, x, y, t: 0, start: fr[0], n: fr[1], dur: o.dur || fr[1] / fps, loop: !!o.loop, scale: o.scale || 1, follow: o.follow, oy: o.oy || 0, center: o.center ?? !FX_ANCHOR[key] });
    }
    updateFx(dt) {
      for (const f of this.fx) { f.t += dt; if (f.follow) { f.x = f.follow.x; f.y = f.follow.y + f.oy; if (f.follow.dead) f.t = f.dur; } }
      this.fx = this.fx.filter(f => f.t < f.dur);
    }

    updateGems(dt) {
      const L = this.leader; if (!L) return;
      const pr = this.mods.pickup;
      for (const g of this.gems) {
        const d = Math.hypot(L.x - g.x, L.y - g.y);
        g.age = (g.age || 0) + dt;
        if (d < pr || g.pull || g.age > 7) { g.pull = true; const s = Math.max(420, d * 1.5) * dt; g.x += (L.x - g.x) / d * s; g.y += (L.y - g.y) / d * s; }
        if (d < 18) {
          g.got = true;
          if (g.silver) { this.silver += g.silver; }
          else this.gainXp(g.v);
        }
      }
      this.gems = this.gems.filter(g => !g.got);
    }
    gainXp(v) {
      this.xp += v; this.expTotal = (this.expTotal || 0) + v;
      while (this.xp >= this.next) {
        this.xp -= this.next; this.level++;
        this.next = Math.round(8 + this.level * 7 + this.level ** 1.6);
        this.ui.offer('level');
      }
    }

    // ---------- 局內升級 ----------
    choices(kind) {
      const out = [];
      const live = this.allies.filter(a => !a.dead && !a.cloneT);
      const fieldFull = live.length >= FIELD_CAP;
      const bench = this.bench.slice();
      const fallen = this.allies.filter(a => a.dead && !a.cloneT && !a.leader);
      const pool = [];
      for (const r of bench) if (!fieldFull) pool.push({ w: 4, type: 'recruit', r, title: '招募 ' + C.merc(r.id).zh, text: 'Lv' + r.lv + '　即刻加入戰場', icon: C.MERC_ART[r.id] });
      if (fallen.length) pool.push({ w: 3, type: 'revive', title: '重整旗鼓', text: '倒下嘅傭兵全部歸隊，全軍回復體力', icon: fallen[0].key });
      pool.push({ w: 2, type: 'mod', k: 'atk', v: .15, title: '全軍攻擊 +15%', text: '所有傭兵普攻同技能傷害上升' });
      pool.push({ w: 2, type: 'mod', k: 'aspd', v: .12, title: '全軍攻速 +12%', text: '出手更快' });
      pool.push({ w: 2, type: 'mod', k: 'hp', v: .2, title: '全軍體力 +20%', text: '最大體力上升並回復' });
      pool.push({ w: 1, type: 'mod', k: 'speed', v: .1, title: '行軍 +10%', text: '移動速度上升' });
      pool.push({ w: 1, type: 'mod', k: 'pickup', v: 40, title: '拾取範圍擴大', text: '經驗同銀兩更遠就吸過嚟' });
      if (live.some(a => Object.keys(a.skillCd).length || a.heal)) pool.push({ w: 2, type: 'mod', k: 'cd', v: -.12, title: '技能冷卻 -12%', text: '技能同治療更頻密' });
      for (const a of live) if (Object.keys(a.skillCd).length) pool.push({ w: 1.5, type: 'awaken', a, title: a.name + '・' + Object.keys(a.skillCd)[0] + ' 強化', text: '技能傷害 +40%', icon: a.key });
      for (const f of C.GS.forms) {
        const lv = this.form === f ? this.formLv + 1 : 1;
        if (lv > 5) continue;
        pool.push({ w: this.form === f ? 2 : (this.form ? .4 : 1), type: 'form', f, lv, title: f.n + ' Lv' + lv, text: f.lv[lv - 1].map(([k, v]) => k + '+' + v).join('　') + (this.form && this.form !== f ? '（取代 ' + this.form.n + '）' : '') });
      }
      if (live.some(a => a.hp < a.maxhp * .6)) pool.push({ w: 2, type: 'heal', title: '人蔘', text: C.GS.cons.gi144.desc + '：全軍回復 50% 體力' });
      const n = kind === 'chest' ? 3 : 3;
      while (out.length < n && pool.length) {
        let r = Math.random() * pool.reduce((s, p) => s + p.w, 0);
        const i = pool.findIndex(p => (r -= p.w) <= 0);
        out.push(pool.splice(i < 0 ? 0 : i, 1)[0]);
      }
      if (kind === 'chest') out.forEach(c => { if (c.type === 'mod' && c.k !== 'pickup') { c.v *= 2; c.title = c.title.replace(/\d+%/, m => parseInt(m) * 2 + '%'); } });
      return out;
    }
    apply(c) {
      if (c.type === 'recruit') { this.bench = this.bench.filter(r => r !== c.r); const a = this.addAlly(c.r); a.x = this.leader.x + rnd(-40, 40); a.y = this.leader.y + rnd(-40, 40); }
      else if (c.type === 'revive') { for (const a of this.allies) if (a.dead && !a.cloneT) { a.dead = false; a.hp = a.maxhp; a.x = this.leader.x + rnd(-40, 40); a.y = this.leader.y + rnd(-40, 40); } for (const a of this.allies) a.hp = a.maxhp; }
      else if (c.type === 'mod') {
        this.mods[c.k] += c.v;
        if (c.k === 'hp') for (const a of this.allies) { a.maxhp *= (1 + c.v); a.hp = Math.min(a.maxhp, a.hp + a.maxhp * c.v + a.maxhp * .2); }
      }
      else if (c.type === 'awaken') c.a.skillMul += .4;
      else if (c.type === 'heal') for (const a of this.allies) if (!a.dead) a.hp = Math.min(a.maxhp, a.hp + a.maxhp * .5);
      else if (c.type === 'form') this.setForm(c.f, c.lv);
    }
    setForm(f, lv) {
      // 先拎走舊陣型效果
      if (this.formMods) for (const k in this.formMods) this.mods[k] -= this.formMods[k];
      this.form = f; this.formLv = lv;
      const m = {};
      for (const [k, v] of f.lv[lv - 1]) {
        if (k === '生命力') m.hp = (m.hp || 0) + v * .004;
        else if (k === '攻擊力') m.atk = (m.atk || 0) + v * .0025;
        else if (k === '攻擊速度') m.aspd = (m.aspd || 0) + v * .05;
        else if (k === '打擊抵抗' || k === '法術抵抗') m.armor = (m.armor || 0) + v * .015;
        else if (k === '智力') m.skill = (m.skill || 0) + v * .004;
        else if (k === '移動速度') m.speed = (m.speed || 0) + v * .01;
        else if (k === '技能射程') m.range = (m.range || 0) + v * .15;
        else if (k === '視野') m.pickup = (m.pickup || 0) + v * 10;
      }
      for (const k in m) this.mods[k] += m[k];
      if (m.hp) for (const a of this.allies) { a.maxhp *= 1 + m.hp - (this.prevFormHp || 0); a.hp = Math.min(a.hp, a.maxhp); }
      this.prevFormHp = m.hp || 0;
      this.formMods = m;
    }

    finish(win) {
      if (this.over) return;
      this.over = true;
      this.ui.finish({ win, fallen: !!this.fallen, zone: this.opts.zoneIndex, expTotal: this.expTotal || 0, kills: this.kills, silver: this.silver, time: this.t, captured: this.captured, level: this.level, fielded: this.allies.filter(a => !a.cloneT).map(a => a.r) });
    }

    // ---------- 繪圖 ----------
    get zoom() { const d = devicePixelRatio || 1; return clamp(Math.min(this.cv.width, this.cv.height) / d / 560, 1, 1.4) * d; }

    render() {
      const g = this.ctx, W = this.cv.width, H = this.cv.height, z = this.zoom;
      g.imageSmoothingEnabled = false;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#1d1a12'; g.fillRect(0, 0, W, H);
      g.setTransform(z, 0, 0, z, Math.round(W / 2 - this.cam.x * z), Math.round(H / 2 - this.cam.y * z));
      this.drawGround(g, W / z, H / z);
      // 地面特效
      for (const f of this.fx) if (f.center && f.key.includes('floor') || f.key === 'fx_magic6c') this.drawFx(g, f);
      for (const gm of this.gems) this.drawGem(g, gm);
      // 依 y 排序
      const list = [...this.enemies, ...this.allies.filter(a => !a.dead || a.deadT < .6)];
      list.sort((a, b) => a.y - b.y);
      for (const u of list) this.drawUnit(g, u);
      for (const f of this.fx) if (!(f.center && f.key.includes('floor') || f.key === 'fx_magic6c')) this.drawFx(g, f);
      for (const s of this.shots) this.drawShot(g, s);
      for (const u of this.allies) if (!u.dead) this.drawBar(g, u);
      for (const e of this.enemies) if (!e.dead && (e.elite || e.boss)) this.drawBar(g, e);
      g.textAlign = 'center';
      for (const t of this.texts) {
        g.globalAlpha = Math.min(1, 1.6 - t.t * 1.4);
        g.font = (t.small ? '700 15px ' : '700 17px ') + 'system-ui,sans-serif';
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(t.s, t.x, t.y);
        g.fillStyle = t.c; g.fillText(t.s, t.x, t.y);
      }
      g.globalAlpha = 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (this.touch) {
        const d = devicePixelRatio || 1;
        g.strokeStyle = 'rgba(255,240,200,.45)'; g.lineWidth = 3 * d;
        g.beginPath(); g.arc(this.touch.ox * d, this.touch.oy * d, 46 * d, 0, 7); g.stroke();
        const dx = this.touch.x - this.touch.ox, dy = this.touch.y - this.touch.oy, l = Math.min(46, Math.hypot(dx, dy)), an = Math.atan2(dy, dx);
        g.fillStyle = 'rgba(255,240,200,.5)'; g.beginPath(); g.arc((this.touch.ox + Math.cos(an) * l) * d, (this.touch.oy + Math.sin(an) * l) * d, 18 * d, 0, 7); g.fill();
      }
    }

    drawGround(g, w, h) {
      const tiles = this.plan.tiles, base = A.atlas(tiles[0]), patch = A.atlas(tiles[1]);
      if (!base || !A.ready(tiles[0])) return;
      const cx = this.cam.x, cy = this.cam.y;
      // 等角地磚：(i, j) → (32(i - j), 16(i + j))
      const x0 = cx - w / 2 - 64, x1 = cx + w / 2 + 64, y0 = cy - h / 2 - 32, y1 = cy + h / 2 + 32;
      const iMin = Math.floor((x0 / 32 + y0 / 16) / 2) - 2, iMax = Math.ceil((x1 / 32 + y1 / 16) / 2) + 2;
      const jMin = Math.floor((y0 / 16 - x1 / 32) / 2) - 2, jMax = Math.ceil((y1 / 16 - x0 / 32) / 2) + 2;
      for (let i = iMin; i <= iMax; i++) for (let j = jMin; j <= jMax; j++) {
        const x = 32 * (i - j), y = 16 * (i + j);
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        const hsh = ((i * 73856093) ^ (j * 19349663)) >>> 0;
        const usePatch = patch && A.ready(tiles[1]) && hsh % 23 === 0;
        const key = usePatch ? tiles[1] : tiles[0];
        const at = A.atlas(key), use = at.use;
        const idx = use ? use[(hsh >>> 5) % use.length] : (hsh >>> 5) % at.f.length;
        A.drawFrame(g, key, idx, x, y, { center: true });
      }
    }

    drawUnit(g, u) {
      const isAlly = u.side === 'ally';
      let name = u.anim || 'move', dur = name === 'attack' ? .5 : name === 'idle' ? 1.2 : .75;
      if (u.stun > 0) name = 'idle';
      const t = name === 'attack' ? u.animT - u.attackT : u.animT;
      const fr = A.unitFrame(u.key, name, u.dir, t, dur, name !== 'attack');
      if (!fr) return;
      let alpha = u.alpha ?? 1;
      if (u.dead) alpha *= Math.max(0, 1 - u.deadT * 2);
      const sc = u.scale || 1;
      if (u.boss || u.elite) {
        g.fillStyle = u.boss ? 'rgba(200,40,30,.28)' : 'rgba(230,170,40,.25)';
        g.beginPath(); g.ellipse(u.x, u.y, 34 * sc, 15 * sc, 0, 0, 7); g.fill();
      }
      if (isAlly && u.leader) {
        g.strokeStyle = 'rgba(255,215,120,.8)'; g.lineWidth = 2;
        g.beginPath(); g.ellipse(u.x, u.y, 26, 11, 0, 0, 7); g.stroke();
      }
      A.drawFrame(g, u.key, fr.idx, u.x, u.y + (u.dead ? u.deadT * 20 : 0), { flip: fr.flip, scale: sc, alpha });
      if (u.flash > 0) A.drawFrame(g, u.key, fr.idx, u.x, u.y, { flip: fr.flip, scale: sc, alpha: alpha * .6, blend: 'lighter' });
    }

    drawBar(g, u) {
      const a = A.atlas(u.key), sc = u.scale || 1;
      const top = a ? (a.top - a.ay) * sc : -80;
      const w = u.boss ? 70 : 34, y = u.y + top - 8;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(u.x - w / 2 - 1, y - 1, w + 2, 6);
      g.fillStyle = u.side === 'ally' ? (u.leader ? '#ffd36b' : '#62d36f') : '#e0483a';
      g.fillRect(u.x - w / 2, y, w * Math.max(0, u.hp / u.maxhp), 4);
    }

    drawFx(g, f) {
      const a = A.atlas(f.key); if (!a) return;
      let i = Math.floor(f.t / f.dur * f.n);
      if (f.loop) i = Math.floor(f.t * 18) % f.n;
      i = Math.min(f.n - 1, i);
      if (f.center) A.drawFrame(g, f.key, f.start + i, f.x, f.y, { center: true, scale: f.scale });
      else {
        g.save(); g.translate(f.x, f.y); g.scale(f.scale, f.scale);
        const fr = a.f[f.start + i];
        if (fr) { const img = A.IMAGES.get(a.pages[fr[4]]); if (img) { g.drawImage(img, fr[5], fr[6], fr[2], fr[3], fr[0] - a.w / 2, fr[1] - a.h * .88, fr[2], fr[3]); } }
        g.restore();
      }
    }

    drawShot(g, s) {
      if (s.delay > 0) return;
      if (s.kind === 'arrow') {
        const an = Math.atan2(s.vy, s.vx);
        g.save(); g.translate(s.x, s.y); g.rotate(an);
        g.strokeStyle = '#d9c7a0'; g.lineWidth = 2; g.beginPath(); g.moveTo(-16, 0); g.lineTo(10, 0); g.stroke();
        g.fillStyle = '#eee'; g.beginPath(); g.moveTo(14, 0); g.lineTo(8, -3); g.lineTo(8, 3); g.fill();
        g.restore();
      } else if (s.kind === 'needle') {
        A.drawFrame(g, 'fx_needle', Math.floor(this.t * 20) % 9, s.x, s.y, { center: true, scale: 1.6 });
      } else if (s.kind === 'fx') {
        A.drawFrame(g, s.fx, Math.floor(this.t * 14) % A.atlas(s.fx).f.length, s.x, s.y, { center: true, scale: 1.2, flip: s.vx > 0 });
      } else {
        const gr = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, 10);
        gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(1, 'rgba(120,180,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(s.x, s.y, 10, 0, 7); g.fill();
      }
    }

    drawGem(g, gm) {
      if (gm.silver) {
        g.fillStyle = '#d7d7d7'; g.strokeStyle = '#6d6d6d';
        g.beginPath(); g.ellipse(gm.x, gm.y, 6, 4, 0, 0, 7); g.fill(); g.stroke();
        return;
      }
      const r = gm.big ? 7 : 4.5;
      g.fillStyle = gm.big ? '#ffcc4d' : '#7fd6ff';
      g.beginPath(); g.moveTo(gm.x, gm.y - r * 1.4); g.lineTo(gm.x + r, gm.y); g.lineTo(gm.x, gm.y + r * 1.4); g.lineTo(gm.x - r, gm.y); g.fill();
    }

    say(x, y, s, c, small) { if (s === '' || s == null) return; if (small && this.texts.length > 80) return; this.texts.push({ x, y, s: String(s), c, t: 0, small }); }
  }

  window.Battle = Battle;
  window.BattleConst = { RUN_TIME, MID_TIME };
})();
