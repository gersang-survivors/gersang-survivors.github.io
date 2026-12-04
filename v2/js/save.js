// 存檔（localStorage）
(function () {
  const KEY = 'gsv2-save';
  let uidSeq = 1;
  function fresh() {
    return {
      v: 1, silver: 3000,
      roster: [
        { uid: 1, id: 'guU01', lv: 1, exp: 0 },
        { uid: 2, id: 'guU02', lv: 1, exp: 0 },
      ],
      party: [1, 2],
      unlocked: 1, cleared: {}, best: {}, runs: 0,
    };
  }
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s || s.v !== 1) s = fresh();
    uidSeq = Math.max(0, ...s.roster.map(r => r.uid)) + 1;
    s.party = s.party.filter(u => s.roster.some(r => r.uid === u));
    if (!s.party.length && s.roster.length) s.party = [s.roster[0].uid];
    return s;
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 私密模式 */ } }
  function addMerc(s, id, lv = 1) {
    const r = { uid: uidSeq++, id, lv, exp: lv > 1 ? Content.expFor(lv) : 0 };
    s.roster.push(r);
    return r;
  }
  function reset() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  // 加經驗，用原版經驗表升級；回傳升咗幾多級
  function giveExp(r, amount) {
    const before = r.lv;
    r.exp += Math.round(amount);
    while (r.lv < 199 && r.exp >= Content.expFor(r.lv + 1)) r.lv++;
    return r.lv - before;
  }
  window.Save = { load, save, addMerc, reset, giveExp, fresh };
})();
