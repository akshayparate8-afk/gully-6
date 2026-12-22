// Run "node seal.js" after editing index.html.
// Lists fingerprints of our own script and style, so the browser runs those and nothing else.
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
function seal(html) {
  const hashes = tag => [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))]
    .map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
  // connect-src is off. Add the analytics address there when ANALYTICS_URL is set.
  const policy = `default-src 'none'; script-src ${hashes('script')}; style-src ${hashes('style')}; connect-src 'none'; base-uri 'none'; form-action 'none'`;
  return html.replace(/(http-equiv="Content-Security-Policy" content=")[^"]*/, (_, a) => a + policy);
}
module.exports = { seal };
if (require.main === module) {
  const f = path.join(__dirname, 'index.html'); fs.writeFileSync(f, seal(fs.readFileSync(f, 'utf8'))); console.log('Sealed index.html');
}
