// Generates poster (600x900) art for every seed movie from the photos in scripts/source-images.
// Usage: node scripts/generate-art.cjs   (needs Playwright + network access to Google Fonts)
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const POS = { neon: '50% 40%', desert: '60% 50%', train: '30% 50%', spy: '70% 50%', madras: '45% 50%', stardust: '78% 50%', ocean: '55% 50%', kingdom: '40% 50%', velocity: '62% 50%', moon: '48% 50%', thunder: '55% 50%', monsoon: '82% 50%', nebula: '35% 50%', forest: '50% 50%' };

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

(async () => {
  const { MOVIES } = await import(path.join(root, 'src/data/seed.js'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 600, height: 900 }, deviceScaleFactor: 1 });
  const fonts = [...new Set(MOVIES.map((m) => m.font))].map((f) => 'family=' + f.replace(/ /g, '+') + ':wght@400;600;700').join('&');
  for (const m of MOVIES) {
    const img = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, 'source-images', m.image + '.jpg')).toString('base64');
    const d = new Date(m.release_date);
    const when = m.status === 'coming_soon' ? `IN CINEMAS ${MONTHS[d.getMonth()]} ${d.getDate()}` : 'NOW SHOWING IN CINEMAS';
    const words = m.title.split(' ');
    const size = m.font === 'Russo One' ? 86 : m.title.length > 14 ? 74 : m.title.length > 9 ? 92 : 112;
    const html = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?${fonts}&family=Oswald:wght@300;400;500&display=block" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box} body{width:600px;height:900px;overflow:hidden;background:#000;font-family:Oswald}
.bg{position:absolute;inset:0;background:url(${img}) ${POS[m.image] || 'center'}/cover;filter:saturate(1.15) contrast(1.08)}
.v{position:absolute;inset:0;background:radial-gradient(120% 80% at 50% 35%,transparent 30%,rgba(0,0,0,.65) 100%),linear-gradient(180deg,rgba(0,0,0,.65) 0%,rgba(0,0,0,0) 22%,rgba(0,0,0,0) 45%,rgba(0,0,0,.85) 72%,#000 100%)}
.top{position:absolute;top:34px;left:0;right:0;text-align:center;color:#fff;letter-spacing:.42em;font-size:13px;font-weight:400;opacity:.9}
.tag{position:absolute;top:62px;left:60px;right:60px;text-align:center;color:#ddd;font-size:15px;font-weight:300;letter-spacing:.06em;font-style:italic}
.title{position:absolute;left:30px;right:30px;bottom:190px;text-align:center;color:#fff;font-family:'${m.font}';font-size:${size}px;line-height:.95;font-weight:700;text-transform:${m.font.includes('Playfair') || m.font.includes('Yeseva') || m.font.includes('DM Serif') || m.font.includes('Fredoka') ? 'none' : 'uppercase'};text-shadow:0 0 40px ${m.accent}88,0 4px 18px rgba(0,0,0,.8);letter-spacing:${m.font === 'Cinzel' || m.font.includes('Cormorant') || m.font === 'Raleway' ? '.08em' : '.01em'}}
.line{position:absolute;bottom:166px;left:50%;width:90px;height:3px;margin-left:-45px;background:${m.accent};box-shadow:0 0 18px ${m.accent}}
.when{position:absolute;bottom:126px;left:0;right:0;text-align:center;color:${m.accent};letter-spacing:.32em;font-size:16px;font-weight:500}
.bill{position:absolute;bottom:42px;left:50px;right:50px;text-align:center;color:#8a8a8a;font-size:10.5px;line-height:1.5;letter-spacing:.12em;text-transform:uppercase;font-weight:300}
.brand{position:absolute;bottom:16px;left:0;right:0;text-align:center;color:#e50914;font-size:11px;letter-spacing:.5em;font-weight:500}
.cert{position:absolute;bottom:80px;left:50%;transform:translateX(-50%);border:1px solid #777;color:#bbb;font-size:11px;padding:2px 8px;letter-spacing:.1em}
</style></head><body>
<div class="bg"></div><div class="v"></div>
<div class="top">A ${m.director.toUpperCase()} FILM</div>
<div class="tag">${m.tagline}</div>
<div class="title">${words.join('<br>')}</div>
<div class="line"></div>
<div class="when">${when}</div>
<div class="cert">${m.certificate} &nbsp;•&nbsp; ${m.language.toUpperCase()}</div>
<div class="bill">${m.cast.map((c) => c.name).join(' &nbsp; ')}<br>directed by ${m.director} &nbsp; ${m.genres.join(' / ')}</div>
<div class="brand">SHRUTHIFLIX</div>
</body></html>`;
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(root, 'public/images/posters', m.id + '.jpg'), type: 'jpeg', quality: 86 });
    console.log('poster', m.id);
  }
  await browser.close();
})();
