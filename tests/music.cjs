// Comprova la música de fons: cada escena i cada joc (menys Concert de tecles) té una peça incrustada que es pot
// descodificar, la portada i un joc la fan sonar, i si una peça falla torna la música generada per codi.
// Ús: node tests/music.cjs dist/LECAA-Tecla.html
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const file = path.resolve(process.argv[2] || 'dist/LECAA-Tecla.html');
  const server = require('http').createServer((q, s) => { s.setHeader('Content-Type', 'text/html'); fs.createReadStream(file).pipe(s); });
  await new Promise(r => server.listen(8785, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const fails = [];
  const open = async hash => {
    const page = await browser.newPage(); page.on('pageerror', e => fails.push(hash + ': ' + e));
    await page.goto('http://127.0.0.1:8785/#' + hash);
    await page.waitForFunction(() => typeof Games !== 'undefined' && Games.list.length >= 25, null, { timeout: 120000 });
    await page.mouse.click(5, 5); await page.waitForTimeout(2500);
    return page;
  };
  const state = page => page.evaluate(() => ({ track: Music.wantedTrack, file: MusicTracks.cur && MusicTracks.cur.id, procedural: !!Music.timer }));
  try {
    let page = await open('');
    const r = await page.evaluate(async () => {
      const bad = [], want = ['menu', 'players', 'island', 'voyage', 'museum'].concat(Games.sorted().filter(d => d.id !== 14).map(d => 'g' + String(d.id).padStart(2, '0')));
      for (const id of want) {
        if (!MusicTracks.has(id)) { bad.push('falta ' + id); continue; }
        try { const b = await MusicTracks.decode(id); if (b.duration < 45) bad.push(id + ' massa curta: ' + b.duration); } catch (e) { bad.push(id + ' no es descodifica'); }
      }
      if (MusicTracks.has('g14')) bad.push('Concert de tecles no ha de tenir música');
      return { bad, n: want.length };
    });
    fails.push(...r.bad);
    const t = await state(page); if (t.file !== 'menu') fails.push('portada: ' + JSON.stringify(t));
    await page.close();
    page = await open('play=7&lvl=1&voice=0');
    const g = await state(page); if (g.file !== 'g07' || g.procedural) fails.push('joc 7: ' + JSON.stringify(g));
    await page.evaluate(() => { MUSIC_AUDIO.g07 = 'data:audio/mpeg;base64,AAAA'; MusicTracks.cache.clear(); Music.refresh(); });
    await page.waitForTimeout(1500);
    const f = await state(page); if (f.file || !f.procedural) fails.push('reserva procedural: ' + JSON.stringify(f));
    await page.close();
    console.log(fails.length ? 'ERRORS:\n' + fails.join('\n') : `ok: ${r.n} peces, portada i joc 7 sonen, reserva procedural correcta`);
  } finally { await browser.close(); server.close(); }
  process.exit(fails.length ? 1 : 0);
})();
