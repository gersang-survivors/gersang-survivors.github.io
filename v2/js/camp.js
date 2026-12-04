// 營地介面：出征、傭兵、訓練所、合成所
(function () {
  const C = window.Content, A = window.Assets;
  const $ = s => document.querySelector(s);
  const PARTY_MAX = 6;
  const EXP_RATE = 25;     // 局後經驗倍率（遊戲化）
  const HIRE_RATE = 0.1;   // 訓練所價錢 = 原作價 × 0.1
  const JOB_RATE = 1 / 200;// 轉職手續費 = 目標原作價 ÷ 200

  let S, tab = null, onStart;
  const TITLES = { go: '出征', mercs: '傭兵', hire: '訓練所', fuse: '合成所', more: '設定' };

  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : String(k));
    return e;
  }
  function pic(key, size = 64) {
    const c = A.portrait(key, size);
    if (!c) return el('span', { class: 'small' }, '?');
    const d = document.createElement('canvas'); d.width = c.width; d.height = c.height;
    d.getContext('2d').drawImage(c, 0, 0);
    return d;
  }
  function mercName(id) { return C.merc(id)?.zh || id; }
  function refresh() {
    $('#silver').textContent = S.silver.toLocaleString();
    const lead = S.roster.find(r => r.uid === S.party[0]);
    $('#hubLeader').replaceChildren(...(lead ? [el('b', {}, C.merc(lead.id).zh), 'Lv ' + lead.lv + '　出戰 ' + S.party.length + ' 隻'] : []));
    render(); Save.save(S);
  }

  function render() {
    if (!tab) { $('#sheet').hidden = true; return; }
    const body = $('#sheetBody'), y = body.scrollTop;
    $('#sheetTitle').textContent = TITLES[tab];
    body.replaceChildren(({ go: tabGo, mercs: tabMercs, hire: tabHire, fuse: tabFuse, more: tabMore }[tab])());
    $('#sheet').hidden = false;
    body.scrollTop = y;
  }
  function open(t) { const changed = t !== tab; tab = t; render(); if (changed) $('#sheetBody').scrollTop = 0; buzz(8); }
  function close() { tab = null; $('#sheet').hidden = true; }
  function buzz(ms) { try { navigator.vibrate?.(ms); } catch (e) { /* ignore */ } }

  function partyBar() {
    const bar = el('div', { class: 'partyBar' }, el('b', {}, '出戰名單'));
    S.party.forEach((u, i) => {
      const r = S.roster.find(x => x.uid === u);
      if (!r) return;
      bar.append(el('span', { title: mercName(r.id) }, pic(C.MERC_ART[r.id], 40)), el('span', { class: 'small' }, (i === 0 ? '★' : '') + mercName(r.id) + ' Lv' + r.lv));
    });
    bar.append(el('span', { class: 'small' }, '（' + S.party.length + '/' + PARTY_MAX + '，主將＋第二位開局上場，其餘喺局內升級時招募）'));
    return bar;
  }

  function tabGo() {
    const wrap = el('div', {}, partyBar());
    const zones = el('div', { class: 'zones' });
    C.ZONE_PLAN.forEach((p, i) => {
      const z = C.GS.zones[p.idx];
      const locked = i >= S.unlocked;
      const mons = el('div', { class: 'mons' });
      for (const m of z.reg) if (C.MON_ART[m.id]) mons.append(el('span', { title: m.zh }, pic(C.MON_ART[m.id], 44)));
      const mid = C.monster(p.mid), boss = C.monster(p.boss);
      zones.append(el('div', { class: 'zone' + (locked ? ' locked' : '') },
        el('h3', {}, z.zh, S.cleared[i] ? el('span', { class: 'tag gold' }, '已平定') : null),
        el('div', { class: 'small' }, '出現：', z.reg.filter(m => C.MON_ART[m.id]).map(m => m.zh).join('、')),
        mons,
        el('div', { class: 'small' }, '2:30 中首領 ', mid.zh, '　5:00 地圖首領 ', boss.zh),
        S.best[i] ? el('div', { class: 'small' }, '最佳：擊殺 ' + S.best[i].kills) : null,
        el('div', { class: 'row', style: 'margin-top:10px' },
          el('button', { class: 'gold', disabled: locked || !S.party.length, onclick: () => { close(); onStart(i); } }, locked ? '未開放' : '出征'))));
    });
    wrap.append(zones);
    wrap.append(el('p', { class: 'note' }, '手機：按住畫面任何位置拖動移動主將。電腦：WASD／方向鍵，Esc 暫停。傭兵會自動攻擊同放技能。'));
    return wrap;
  }

  function mercCard(r) {
    const m = C.merc(r.id), st = C.mercStats(r.id, r.lv);
    const idx = S.party.indexOf(r.uid);
    const next = C.expFor(r.lv + 1), cur = C.expFor(r.lv);
    const pct = next === Infinity ? 100 : Math.max(0, Math.min(100, (r.exp - cur) / (next - cur) * 100));
    const row = el('div', { class: 'row' });
    if (idx < 0) row.append(el('button', { disabled: S.party.length >= PARTY_MAX, onclick: () => { S.party.push(r.uid); refresh(); } }, '加入出戰'));
    else {
      row.append(el('button', { onclick: () => { S.party.splice(idx, 1); refresh(); } }, '移出'));
      if (idx > 0) row.append(el('button', { onclick: () => { S.party.splice(idx, 1); S.party.unshift(r.uid); refresh(); } }, '設為主將'));
    }
    for (const t of m.to) {
      if (t.k !== '轉職' || !C.merc(t.id)) continue;
      const tgt = C.merc(t.id), cost = Math.round((tgt.cost || 200000) * JOB_RATE);
      if (!C.hasArt(t.id)) { row.append(el('button', { disabled: true, title: '未有呢隻傭兵嘅原圖對照' }, '轉職 ' + tgt.zh + '（未開放）')); continue; }
      const ok = r.lv >= (t.lv || 1) && S.silver >= cost;
      row.append(el('button', { disabled: !ok, title: '需要 Lv' + t.lv + '、銀兩 ' + cost, onclick: () => {
        if (!confirm(m.zh + ' 轉職做 ' + tgt.zh + '？（銀兩 ' + cost + '，等級保留）')) return;
        S.silver -= cost; r.id = t.id; refresh();
      } }, '轉職→' + tgt.zh + '（Lv' + t.lv + '・' + cost + '）'));
    }
    if (S.roster.length > 1) row.append(el('button', { onclick: () => {
      if (!confirm('解僱 ' + m.zh + ' Lv' + r.lv + '？')) return;
      S.roster = S.roster.filter(x => x !== r); S.party = S.party.filter(u => u !== r.uid); refresh();
    } }, '解僱'));
    const skills = m.sk.map(s => s.n + (C.SKILLS[s.n] ? '' : '（未改編）'));
    if (C.HEALERS[r.id]) skills.push('治療');
    return el('div', { class: 'card' + (idx >= 0 ? ' sel' : '') + (idx === 0 ? ' lead' : '') },
      el('div', { class: 'pic' }, pic(C.MERC_ART[r.id])),
      el('div', { class: 'info' },
        el('div', { class: 'name' }, m.zh, idx === 0 ? el('span', { class: 'tag gold' }, '主將') : idx > 0 ? el('span', { class: 'tag' }, '出戰 ' + (idx + 1)) : null),
        el('div', { class: 'meta' }, 'Lv ' + r.lv + '　' + (m.wt || '徒手') + (st.ranged ? '・遠程' : '・近戰')),
        el('div', { class: 'xpbar' }, el('i', { style: 'width:' + pct + '%' })),
        el('div', { class: 'meta' }, '攻擊 ' + Math.round(st.atk) + '　體力 ' + st.hp + '　防禦 ' + st.def),
        skills.length ? el('div', { class: 'meta' }, '技能：' + skills.join('、')) : null,
        row));
  }

  function tabMercs() {
    const wrap = el('div', {}, partyBar());
    const grid = el('div', { class: 'grid' });
    const sorted = S.roster.slice().sort((a, b) => (S.party.indexOf(a.uid) + 1 || 99) - (S.party.indexOf(b.uid) + 1 || 99) || b.lv - a.lv);
    for (const r of sorted) grid.append(mercCard(r));
    wrap.append(grid);
    wrap.append(el('p', { class: 'note' }, '轉職路線同等級要求跟巨商原作；轉職後等級保留。打怪有機會收服同名怪物傭兵。'));
    return wrap;
  }

  function tabHire() {
    const grid = el('div', { class: 'grid' });
    for (const id of C.TRAINING) {
      const m = C.merc(id); if (!m || !C.hasArt(id)) continue;
      const cost = Math.round(m.cost * HIRE_RATE), st = C.mercStats(id, 1);
      grid.append(el('div', { class: 'card' },
        el('div', { class: 'pic' }, pic(C.MERC_ART[id])),
        el('div', { class: 'info' },
          el('div', { class: 'name' }, m.zh),
          el('div', { class: 'meta' }, m.desc.replace(/\s+/g, ' ')),
          el('div', { class: 'meta' }, (m.wt || '徒手') + '　攻擊 ' + Math.round(st.atk) + '　體力 ' + st.hp + '　載重 ' + m.lift),
          el('div', { class: 'row' }, el('button', { disabled: S.silver < cost, onclick: () => { S.silver -= cost; Save.addMerc(S, id); refresh(); } }, '僱用（' + cost.toLocaleString() + ' 兩）')))));
    }
    return el('div', {}, el('p', { class: 'note' }, '朝鮮訓練所基礎傭兵。價錢係原作嘅十分之一。'), grid);
  }

  function tabFuse() {
    const grid = el('div', { class: 'grid' });
    const targets = Object.keys(C.MERC_ART).filter(id => C.merc(id)?.from.some(f => f.k === '合成'));
    for (const id of targets) {
      const m = C.merc(id);
      const parts = m.from.filter(f => f.k === '合成');
      const need = parts.map(p => p.id);
      const items = parts.flatMap(p => p.items || []).map(([iid, n]) => (C.GS.items[iid]?.zh || iid) + '×' + n);
      const have = need.map(n => S.roster.find(r => r.id === n && !S.party.includes(r.uid)) || S.roster.find(r => r.id === n));
      const ok = have.every(Boolean) && new Set(have.map(h => h && h.uid)).size === need.length;
      grid.append(el('div', { class: 'card' },
        el('div', { class: 'pic' }, pic(C.MERC_ART[id])),
        el('div', { class: 'info' },
          el('div', { class: 'name' }, m.zh),
          el('div', { class: 'meta' }, '材料：', need.map((n, i) => el('span', { class: 'tag' + (have[i] ? ' gold' : '') }, mercName(n)))),
          items.length ? el('div', { class: 'meta' }, '原作另需：' + items.join('、') + '（本版暫免）') : null,
          el('div', { class: 'row' }, el('button', { disabled: !ok, onclick: () => {
            if (!confirm('用 ' + need.map(mercName).join(' + ') + ' 合成 ' + m.zh + '？材料傭兵會消失。')) return;
            const lv = Math.max(1, Math.round(have.reduce((s, h) => s + h.lv, 0) / have.length));
            S.roster = S.roster.filter(r => !have.includes(r));
            S.party = S.party.filter(u => S.roster.some(r => r.uid === u));
            const nr = Save.addMerc(S, id, lv);
            if (S.party.length < PARTY_MAX) S.party.push(nr.uid);
            refresh();
          } }, '合成')))));
    }
    return el('div', {}, el('p', { class: 'note' }, '合成配方跟巨商原作（材料傭兵喺收服或者訓練所取得）。合成後等級取材料平均。'), grid);
  }

  function tabMore() {
    const info = window.Pack?.info;
    const file = el('input', { type: 'file', hidden: true, onchange: async e => {
      const f = e.target.files[0]; if (!f) return;
      try { await Pack.importFile(f); toast('原圖包已更新，重新載入⋯'); setTimeout(() => location.reload(), 600); }
      catch (err) { toast(err.message); }
    } });
    return el('div', {},
      el('p', {}, '出征次數 ' + S.runs + '　傭兵 ' + S.roster.length + ' 隻'),
      el('p', { class: 'note' }, info ? '原圖包：' + info.count + ' 張圖（' + (info.bytes / 1e6).toFixed(1) + ' MB），已存喺呢部裝置。' : '原圖：讀取本機 PNG 資料夾。'),
      el('div', { class: 'row', style: 'display:flex;gap:8px;flex-wrap:wrap' },
        el('button', { onclick: () => toggleFull() }, '全螢幕'),
        el('label', { class: 'btn' }, '更換原圖包', file),
        el('button', { onclick: () => { location.href = 'anim-check.html'; } }, '原圖動畫校正'),
        el('button', { onclick: () => { if (confirm('清除存檔重新開始？')) { Save.reset(); location.reload(); } } }, '重新開始')),
      el('h3', { style: 'margin:14px 0 4px;font-family:var(--serif);color:var(--gold)' }, '私人雲端'),
      el('p', { class: 'note' }, Cloud.signedIn ? '已登入：' + Cloud.email + '。原圖包存喺只有你帳戶讀到嘅私人儲存。' : '未登入。登入後可以將原圖包放上私人雲端，其他裝置登入就自動有原圖。'),
      Cloud.signedIn ? el('div', { class: 'row', style: 'display:flex;gap:8px;flex-wrap:wrap' },
        el('button', { onclick: async e => {
          const b = await Pack.blob(); if (!b) return toast('呢部裝置冇原圖包可以上傳');
          e.target.disabled = true;
          try { await Cloud.upload(b, (d, n) => { e.target.textContent = '上傳 ' + Math.round(d / n * 100) + '%'; }); toast('已上傳到私人雲端'); }
          catch (err) { toast(err.message); }
          e.target.textContent = '上傳原圖包到雲端'; e.target.disabled = false;
        } }, '上傳原圖包到雲端'),
        el('button', { onclick: () => { Cloud.signOut(); toast('已登出'); render(); } }, '登出')) : null,
      el('h3', { style: 'margin:14px 0 4px;font-family:var(--serif);color:var(--gold)' }, '加到主畫面，當 App 咁玩'),
      el('p', { class: 'note' }, 'Android Chrome：右上角「⋮」→「加到主畫面」／「安裝應用程式」。iPhone Safari：分享按鈕 →「加入主畫面」。之後由主畫面圖示開，就會全螢幕、冇網址列，斷網都玩得。'),
      el('p', { class: 'note' }, '動作分段由原圖自動推算，個別角色方向可能錯，可以喺「原圖動畫校正」修正。'),
      el('p', { class: 'note' }, '巨商素材屬 Joyon Entertainment 所有。網站唔附帶任何原圖；原圖包只供你自己裝置使用，唔好分享。'));
  }
  function toggleFull() {
    const d = document.documentElement;
    if (document.fullscreenElement) return document.exitFullscreen?.();
    const p = (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d);
    p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
  }
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); }

  function show(state, startFn) {
    S = state; onStart = startFn; tab = null;
    $('#hub').hidden = false;
    refresh();
  }
  function hide() { $('#hub').hidden = true; close(); }

  function init() {
    document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open)));
    $('#sheetClose').addEventListener('click', close);
    $('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') close(); });
  }

  // 局後結算
  function settle(state, result, rosterUsed) {
    const fielded = new Set(result.fielded.map(r => r.uid));
    const rows = [];
    const total = result.expTotal * EXP_RATE * (result.win ? 1 : .7);
    for (const u of state.party) {
      const r = state.roster.find(x => x.uid === u); if (!r) continue;
      const gain = Math.round(total * (fielded.has(u) ? 1 : .5));
      const up = Save.giveExp(r, gain);
      rows.push([C.merc(r.id).zh, '+' + gain.toLocaleString(), up ? 'Lv ' + (r.lv - up) + ' → ' + r.lv : 'Lv ' + r.lv]);
    }
    state.silver += result.silver;
    const caught = [];
    for (const id of result.captured) { Save.addMerc(state, id); caught.push(C.merc(id).zh); }
    state.runs++;
    if (result.win) { state.cleared[result.zone] = true; state.unlocked = Math.max(state.unlocked, Math.min(C.ZONE_PLAN.length, result.zone + 2)); }
    const b = state.best[result.zone];
    if (!b || result.kills > b.kills) state.best[result.zone] = { kills: result.kills };
    Save.save(state);
    return { rows, caught };
  }

  window.Camp = { init, show, hide, settle, el, pic, EXP_RATE, toast, toggleFull, buzz, get state() { return S; } };
})();
