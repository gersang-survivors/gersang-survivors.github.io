// 啟動、主迴圈、戰鬥介面
(function () {
  const C = window.Content, A = window.Assets, B = window.BattleConst;
  const $ = s => document.querySelector(s);
  const cv = $('#world');
  let state, battle = null, queue = [], last = 0;

  function resize() {
    const d = devicePixelRatio || 1;
    cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d);
  }
  addEventListener('resize', resize); resize();

  function neededAtlases() {
    const keys = new Set([...Object.values(C.MERC_ART), ...Object.values(C.MON_ART)]);
    for (const s of Object.values(C.SKILLS)) for (const k of ['fx', 'hit', 'floor', 'stick', 'top']) if (s[k]) keys.add(s[k]);
    ['fx_heal', 'fx_needle', 'fx_needleattack'].forEach(k => keys.add(k));
    for (const p of C.ZONE_PLAN) p.tiles.forEach(t => keys.add(t));
    return [...keys].filter(k => window.ATLAS[k]);
  }

  const show = (id, on = true) => { $(id).hidden = !on; };
  async function boot() {
    if ('serviceWorker' in navigator && /^(https:|http:\/\/localhost|http:\/\/127)/.test(location.href)) navigator.serviceWorker.register('sw.js').catch(() => {});
    const titlePage = window.ATLAS.ui_title?.pages[0];
    let ok = !!(await Pack.init());
    if (!ok && location.protocol === 'file:') ok = await Pack.probeLocal(titlePage);
    else if (!ok) ok = await Pack.probeLocal(titlePage);
    show('#boot', false);
    if (!ok) await askPack();
    showTitle(titlePage);
  }
  function askPack() {
    show('#import');
    const msg = t => { $('#importMsg').textContent = t; };
    const bar = (d, n) => { show('#cBarWrap'); $('#cBar').style.width = (n ? d / n * 100 : 0) + '%'; };
    if (Cloud.email) $('#cEmail').value = Cloud.email;
    return new Promise(resolve => {
      const done = r => { msg('完成：' + r.count + ' 張原圖'); show('#import', false); resolve(); };
      async function afterLogin() {
        msg('檢查雲端⋯');
        if (await Cloud.hasPack()) {
          msg('下載原圖包⋯');
          const blob = await Cloud.download((d, n) => { bar(d, n); msg('下載原圖包 ' + (d / 1e6).toFixed(1) + ' / ' + (n / 1e6).toFixed(1) + ' MB'); });
          done(await Pack.importFile(blob));
        } else {
          show('#cloudForm', false); show('#cloudUpload'); msg('');
        }
      }
      async function guard(fn) {
        try { await fn(); } catch (err) { msg(err.message || '出錯'); }
      }
      $('#cloudForm').onsubmit = e => { e.preventDefault(); guard(async () => { msg('登入中⋯'); await Cloud.signIn($('#cEmail').value.trim(), $('#cPass').value); await afterLogin(); }); };
      $('#cSignup').onclick = () => guard(async () => {
        if (!$('#cloudForm').reportValidity()) return;
        msg('註冊中⋯');
        const r = await Cloud.signUp($('#cEmail').value.trim(), $('#cPass').value);
        if (r === 'confirm') msg('已寄確認信去你個電郵。撳信入面嘅連結（打開嘅頁面唔使理），再返嚟按「登入」。');
        else await afterLogin();
      });
      $('#upFile').onchange = e => guard(async () => {
        const f = e.target.files[0]; if (!f) return;
        const r = await Pack.importFile(f);
        msg('上傳到私人雲端⋯');
        await Cloud.upload(f, (d, n) => { bar(d, n); msg('上傳 ' + (d / 1e6).toFixed(1) + ' / ' + (n / 1e6).toFixed(1) + ' MB'); });
        done(r);
      });
      $('#packFile').onchange = e => guard(async () => { const f = e.target.files[0]; if (f) done(await Pack.importFile(f)); });
    });
  }
  function showTitle(page) {
    const url = Pack.url(page) || encodeURI(page);
    $('#titleArt').style.backgroundImage = 'url("' + url + '")';
    show('#title');
    let started = false;
    $('#title').addEventListener('pointerup', async () => {
      if (started) return; started = true;
      if (matchMedia('(pointer:coarse)').matches) Camp.toggleFull();
      show('#titleTap', false); show('#titleLoad');
      const keys = neededAtlases();
      const missing = await A.preload(keys, (d, n) => {
        $('#loadBar').style.width = (d / n * 100) + '%';
        $('#loadText').textContent = '載入原圖 ' + d + ' / ' + n;
      });
      if (missing > keys.length / 2) { $('#loadText').textContent = '有 ' + missing + ' 張原圖讀唔到，請喺設定更換原圖包。'; }
      state = Save.load();
      show('#title', false);
      Camp.init();
      Camp.show(state, start);
    });
  }

  // ---------- 戰鬥 ----------
  const ui = {
    offer(kind) { Camp.buzz(kind === 'chest' ? [20, 40, 20] : 15); queue.push(kind); if (!battle.paused) nextOffer(); },
    banner(text) { const b = $('#banner'); b.textContent = text; b.style.opacity = 1; clearTimeout(ui.bt); ui.bt = setTimeout(() => { b.style.opacity = 0; }, 2600); },
    togglePause() {
      if (!battle || battle.over || !$('#cards').hidden) return;
      battle.paused = !battle.paused;
      $('#pause').hidden = !battle.paused;
      if (battle.paused) {
        const live = battle.allies.filter(a => !a.dead && !a.cloneT).map(a => a.name);
        $('#pauseInfo').textContent = '上場：' + live.join('、') + (battle.form ? '　陣型：' + battle.form.n + ' Lv' + battle.formLv : '');
      }
    },
    finish(res) { setTimeout(() => showResult(res), res.win ? 600 : 900); },
  };

  function nextOffer() {
    if (!queue.length || !battle || battle.over) return;
    const kind = queue.shift();
    const list = battle.choices(kind);
    if (!list.length) return nextOffer();
    battle.paused = true;
    $('#cardsTitle').textContent = kind === 'chest' ? '寶箱！揀一樣（效果加倍）' : '升級！Lv ' + battle.level + '　揀一樣';
    const box = $('#cardList');
    box.replaceChildren(...list.map(c => {
      const btn = Camp.el('button', { class: 'pick', onclick: () => {
        battle.apply(c);
        $('#cards').hidden = true;
        battle.paused = false;
        if (queue.length) nextOffer();
      } });
      if (c.icon) btn.append(Camp.pic(c.icon, 48));
      btn.append(Camp.el('b', {}, c.title), Camp.el('span', {}, c.text));
      return btn;
    }));
    $('#cards').hidden = false;
  }

  function start(zoneIndex) {
    const plan = C.ZONE_PLAN[zoneIndex];
    const roster = state.party.map(u => state.roster.find(r => r.uid === u)).filter(Boolean);
    if (!roster.length) return;
    Camp.hide();
    queue = [];
    battle = new window.Battle(cv, ui, { zone: C.GS.zones[plan.idx], plan, zoneIndex, roster });
    $('#hud').hidden = false; $('#bossBar').hidden = true;
    buildParty();
    ui.banner(C.GS.zones[plan.idx].zh);
  }

  function buildParty() {
    const box = $('#party'); box.replaceChildren();
    battle.partyRows = new Map();
  }
  function updateHud() {
    const b = battle;
    $('#hLv').textContent = b.level;
    $('#hXp').style.width = Math.min(100, b.xp / b.next * 100) + '%';
    const t = Math.floor(b.t), left = Math.max(0, B.RUN_TIME - t);
    $('#hTime').textContent = b.bossSpawned ? '首領戰' : Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    $('#hKills').textContent = b.kills; $('#hSilver').textContent = b.silver;
    const boss = b.enemies.find(e => e.boss && !e.dead);
    $('#bossBar').hidden = !boss;
    if (boss) { $('#bossName').textContent = boss.m.zh; $('#bossHp').style.width = Math.max(0, boss.hp / boss.maxhp * 100) + '%'; }
    const box = $('#party');
    for (const a of b.allies) {
      if (a.cloneT != null) continue;
      let row = b.partyRows.get(a);
      if (!row) {
        row = Camp.el('div', { class: 'm' }, Camp.pic(a.key, 30), Camp.el('div', {}, Camp.el('div', {}, a.name), Camp.el('div', { class: 'hp' }, Camp.el('i'))));
        b.partyRows.set(a, row); box.append(row);
      }
      row.classList.toggle('dead', a.dead);
      row.querySelector('.hp i').style.width = Math.max(0, a.hp / a.maxhp * 100) + '%';
    }
  }

  function showResult(res) {
    const out = Camp.settle(state, res);
    $('#resTitle').textContent = res.win ? '平定 ' + C.GS.zones[C.ZONE_PLAN[res.zone].idx].zh + '！' : res.fallen ? '主將倒下' : '撤退';
    const t = Math.floor(res.time);
    const body = Camp.el('div', { class: 'res' },
      Camp.el('p', {}, '時間 ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + '　擊殺 ' + res.kills + '　銀兩 +' + res.silver.toLocaleString() + '　局內 Lv ' + res.level),
      out.caught.length ? Camp.el('p', { style: 'color:#ffcf6b' }, '收服：' + out.caught.join('、')) : null,
      Camp.el('table', {}, ...out.rows.map(r => Camp.el('tr', {}, ...r.map(c => Camp.el('td', {}, c))))),
      Camp.el('p', { class: 'small' }, '上過場嘅傭兵攞全數經驗，冇上場攞一半' + (res.win ? '' : '；未平定只攞七成') + '。'));
    $('#resBody').replaceChildren(body);
    $('#result').hidden = false;
  }

  $('#resOk').onclick = () => {
    $('#result').hidden = true; $('#hud').hidden = true;
    battle.destroy(); battle = null;
    Camp.show(state, start);
  };
  $('#pauseBtn').onclick = () => ui.togglePause();

  $('#resumeBtn').onclick = () => ui.togglePause();
  $('#quitBtn').onclick = () => { $('#pause').hidden = true; battle.paused = false; battle.finish(false); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && battle && !battle.paused && !battle.over && $('#cards').hidden) ui.togglePause(); });

  function loop(ts) {
    const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    if (battle) {
      battle.update(dt);
      battle.render();
      updateHud();
    } else if (!$('#hub').hidden) {
      drawHub(ts / 1000);
    } else {
      const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    }
    requestAnimationFrame(loop);
  }

  // 營地場景：出戰名單喺草地上待機
  function drawHub(t) {
    const g = cv.getContext('2d'), d = devicePixelRatio || 1, W = cv.width, H = cv.height;
    const z = Math.max(1, Math.min(W, H * 1.6) / d / 560) * d;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = '#120d07'; g.fillRect(0, 0, W, H);
    const cx = Math.sin(t * .05) * 40, cy = t * 6 % 32;
    g.setTransform(z, 0, 0, z, W / 2 - cx * z, H / 2 - cy * z);
    const w = W / z, h = H / z, key = C.ZONE_PLAN[0].tiles[0], at = A.atlas(key);
    if (at && A.ready(key)) {
      for (let i = -Math.ceil(w / 64) - 4; i <= Math.ceil(w / 64) + 4; i++) for (let j = -Math.ceil(h / 32) - 4; j <= Math.ceil(h / 32) + 4; j++) {
        const x = 64 * i + (j & 1) * 32, y = 16 * j;
        const hs = ((i * 73856093) ^ (j * 19349663)) >>> 0, use = at.use || [0];
        A.drawFrame(g, key, use[hs % use.length], x, y, { center: true });
      }
    }
    // 暗角
    g.setTransform(1, 0, 0, 1, 0, 0);
    const vg = g.createRadialGradient(W * .55, H * .55, H * .2, W * .55, H * .55, W * .75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.75)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    // 傭兵
    const party = state.party.map(u => state.roster.find(r => r.uid === u)).filter(Boolean);
    const s = z * 1.25, baseX = W * .56, baseY = H * .62;
    const spots = [[0, 0], [-1, -.55], [1, -.55], [-2, -.2], [2, -.2], [0, -1.1]];
    const list = party.map((r, i) => ({ r, x: baseX + spots[i][0] * 78 * s, y: baseY + spots[i][1] * 70 * s, i })).sort((a, b) => a.y - b.y);
    for (const p of list) {
      const key = C.MERC_ART[p.r.id]; if (!A.ready(key)) continue;
      const fr = A.unitFrame(key, 'idle', 7, t + p.i * .37, 1.3, true);
      g.setTransform(s, 0, 0, s, p.x, p.y);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 0, 28, 10, 0, 0, 7); g.fill();
      if (p.i === 0) { g.strokeStyle = 'rgba(255,215,120,.85)'; g.lineWidth = 2 / 1.25; g.beginPath(); g.ellipse(0, 0, 30, 11, 0, 0, 7); g.stroke(); }
      if (fr) A.drawFrame(g, key, fr.idx, 0, 0, { flip: fr.flip });
      g.font = '700 13px "Noto Serif TC",serif'; g.textAlign = 'center';
      g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(C.merc(p.r.id).zh + ' Lv' + p.r.lv, 0, 26);
      g.fillStyle = p.i === 0 ? '#ffd36b' : '#f3e6c8'; g.fillText(C.merc(p.r.id).zh + ' Lv' + p.r.lv, 0, 26);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  window.__game = { get battle() { return battle; }, get state() { return state; }, start };
  boot();
  requestAnimationFrame(loop);
})();
