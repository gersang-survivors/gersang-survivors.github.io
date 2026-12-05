// 原作音效及配樂：本機由 ../Gersang-Original-Art/遊戲資料/音效及配樂/播放/ 讀取，唔放上公開網站
;(() => {
  const root = window.GAME_AUDIO_ROOT ?? '../Gersang-Original-Art/遊戲資料/音效及配樂/播放/Assets/Sounds/'
  const sfxFiles = {
    arrow: 'Effects/eft/arrowshot1.wav', arrowHit: 'Effects/eft/arrowhit.wav', bladeHit: 'Effects/tempeft/siegewarfare/bladehit.wav',
    sword: 'Effects/tempeft/swordk/attack_swordk0.wav', gun: 'Effects/eft/gun1.wav', magic4c: 'Effects/tempeft/magic4c.wav',
    magic6c: 'Effects/tempeft/magic6c.wav', heal: 'Effects/eft/heal.wav', clone: 'Effects/eft/clon.wav',
    quake: 'Effects/eft/earthquake1.wav', lightning: 'Effects/eft/FallingLightning.wav', nova: 'Effects/eft/NovaBullet1.wav',
    levelUp: 'Effects/eft/on_levelup.wav', item: 'Effects/eft/getitem.wav', click: 'Effects/eft/click.wav',
    dieBandit: 'Effects/tempeft/bandit1/die_bandit1.wav', dieDeer: 'Effects/tempeft/on_die_deer1.wav',
    dieTiger: 'Effects/tempeft/tiger/die_tiger.wav', diePirate: 'Effects/tempeft/pirates/die_pirates.wav',
    bowHit: 'Effects/tempeft/siegewarfare/bowhit.wav', stone: 'Effects/eft/dropstone.wav',
    spear: 'Effects/tempeft/siegewarfare/spearattack.wav', spearHit: 'Effects/tempeft/siegewarfare/spearhit.wav',
    bomb: 'Effects/tempeft/kimbomb.wav', tornado: 'Effects/tempeft/tornado.wav', thunder: 'Effects/eft/thunder1.wav',
    justice: 'Effects/tempeft/justicek/attack_justicek0.wav'
  }
  const bgmFiles = {
    camp: 'BGM/Dn_Nunonchon_Kyungmae.ogg', battle: 'BGM/NEW_battle.ogg', gosu: 'BGM/Dn_Gosu_Daegwan.ogg',
    sea: 'BGM/Dn_Haejuk.ogg', muryung: 'BGM/Dn_Muryung.ogg', win: 'BGM/Ba_Win.ogg', lose: 'BGM/Ba_Lose.ogg',
    chosun: 'BGM/Fl_ChosunVillage.ogg', japan: 'BGM/Fl_JapanVillage.ogg', china: 'BGM/Fl_ChinaVillage.ogg',
    taiwan: 'BGM/Fl_TaiwanVillage.ogg'
  }
  const volumes = {sword: .45, arrow: .4, gun: .5, spear: .45, stone: .35, bladeHit: .35, arrowHit: .35, bowHit: .4,
    click: .5, item: .55, levelUp: .7}
  let settings = {music: true, sound: true}
  try { settings = {...settings, ...JSON.parse(localStorage.getItem('openroad-audio') ?? '{}')} } catch {}
  let context = null, master = null
  const buffers = {}, loading = {}, lastPlayed = {}
  let voices = 0
  const music = new Audio()
  music.preload = 'auto'
  music.volume = .42
  let currentTrack = null, wantTrack = null, wantLoop = true

  // 手機版經私人雲端攞檔；本機版直接讀相對路徑
  const resolve = path => window.CloudArt?.enabled ? window.CloudArt.url(path) : Promise.resolve(encodeURI(path))

  function unlock() {
    if (!context) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return
      context = new Context()
      master = context.createGain()
      master.gain.value = .8
      master.connect(context.destination)
    }
    if (context.state === 'suspended') context.resume()
    if (wantTrack && music.paused && settings.music) playMusic(wantTrack, wantLoop, true)
  }
  for (const type of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(type, unlock, {passive: true})

  function load(key) {
    if (buffers[key] || loading[key] || !context) return
    loading[key] = resolve(root + sfxFiles[key]).then(fetch).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
      .then(data => context.decodeAudioData(data)).then(buffer => { buffers[key] = buffer })
      .catch(() => { buffers[key] = null })
  }

  function sfx(key, volume = 1) {
    if (!settings.sound || !sfxFiles[key]) return
    if (!context) return
    const now = performance.now()
    if (now - (lastPlayed[key] ?? 0) < 75 || voices >= 10) return
    const buffer = buffers[key]
    if (!buffer) { load(key); return }
    lastPlayed[key] = now
    const source = context.createBufferSource()
    const gain = context.createGain()
    gain.gain.value = (volumes[key] ?? .6) * volume
    source.buffer = buffer
    source.playbackRate.value = .96 + Math.random() * .08
    source.connect(gain).connect(master)
    voices += 1
    source.onended = () => { voices -= 1 }
    source.start()
  }

  function playMusic(key, loop = true, force = false) {
    wantTrack = key
    wantLoop = loop
    if (!settings.music || !bgmFiles[key]) { music.pause(); return }
    if (!force && currentTrack === key && !music.paused) return
    currentTrack = key
    music.loop = loop
    resolve(root + bgmFiles[key]).then(url => {
      if (currentTrack !== key) return
      music.src = url
      music.currentTime = 0
      music.play().catch(() => {})
    }).catch(() => {})
  }
  music.addEventListener('ended', () => {
    if (!wantLoop && (wantTrack === 'win' || wantTrack === 'lose')) currentTrack = null
  })

  function setOption(name, value) {
    settings[name] = value
    try { localStorage.setItem('openroad-audio', JSON.stringify(settings)) } catch {}
    if (name === 'music') {
      if (value && wantTrack) playMusic(wantTrack, wantLoop, true)
      else music.pause()
    }
  }

  function preload() {
    if (!context) return
    for (const key of ['sword', 'arrow', 'stone', 'bladeHit', 'item', 'levelUp', 'click', 'dieBandit']) load(key)
  }
  window.addEventListener('pointerdown', preload, {once: true})

  window.GameAudio = {sfx, music: playMusic, setOption, get settings() { return {...settings} }, unlock}
})()
