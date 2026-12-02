// Comprova que cada consigna de cada joc i nivell (i l'explicació del viatge en vaixell) té locució enregistrada en els 6 idiomes,
// que l'explicació la reprodueix (no la veu sintètica) i que la partida espera que acabi.
// Ús: node tests/tutorial-voices.cjs dist/LECAA-Tecla.html
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const file = path.resolve(process.argv[2] || 'dist/LECAA-Tecla.html');
  const server = require('http').createServer((q, s) => { s.setHeader('Content-Type', 'text/html'); fs.createReadStream(file).pipe(s); });
  await new Promise(r => server.listen(8784, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  let fail = 0;
  try {
    for (const lang of ['ca', 'es', 'eu', 'gl', 'en', 'fr']) {
      const page = await browser.newPage(), errors = [];
      page.on('pageerror', e => errors.push(String(e)));
      await page.goto('http://127.0.0.1:8784/#lang=' + lang);
      await page.waitForFunction(() => typeof Games !== 'undefined' && Games.list.length >= 25, null, { timeout: 120000 });
      const r = await page.evaluate(async () => {
        const missing = [];
        for (const d of Games.sorted()) for (let l = 1; l <= 6; l++) { const g = d.goal(l); if (!TutClips.url(L_(g))) missing.push(d.id + '/' + l + ': ' + g); }
        // per defecte l'explicació només sona el primer cop de cada jugador
        if (Settings.intro !== 'primer') missing.push('defecte: ' + Settings.intro);
        const pr = { id: 'prova' + Math.random() };
        if (!introWanted({ id: 99 }, pr) || introWanted({ id: 99 }, pr)) missing.push('primer cop');
        // explicació del viatge en vaixell (calibratge)
        if (!TutClips.url(L_('Troba cada lletra al teclat.'))) missing.push('viatge: ' + L_('Troba cada lletra al teclat.'));
        // l'explicació real del joc 1: sona la locució, no el TTS, i la partida no comença abans que acabi
        Settings.voice = true; Settings.intro = 'sempre'; let tts = 0; const say = TTS.say; TTS.say = async () => { tts++; };
        const sc = new GameScene(Games.byId[1], 1, null); sc.enter();
        await new Promise(r => setTimeout(r, 400));
        const playing = TutClips.playing(), dur = TutClips.audio && TutClips.audio.duration;
        sc.st = (sc.def.demoTime || 9) + 0.1; sc.update(0.016); const waited = sc.state === 'intro';
        Voice.stop(); TTS.say = say;
        return { missing, playing, dur, tts, waited };
      });
      const ok = !r.missing.length && r.playing && !r.tts && r.waited && !errors.length;
      if (!ok) fail++;
      console.log(lang, ok ? 'OK' : 'FAIL', JSON.stringify({ missing: r.missing.length, playing: r.playing, dur: r.dur, tts: r.tts, waitsForClip: r.waited, errors }));
      if (r.missing.length) console.log(r.missing.join('\n'));
      await page.close();
    }
  } finally { await browser.close(); server.close(); }
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.error(e); process.exitCode = 1; });
