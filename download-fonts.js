const fs = require('fs');
const https = require('https');
const path = require('path');

const fonts = [
  { url: 'https://github.com/rsms/inter/raw/master/docs/font-files/Inter-Regular.woff2', name: 'Inter-Regular.woff2' },
  { url: 'https://github.com/rsms/inter/raw/master/docs/font-files/Inter-Medium.woff2', name: 'Inter-Medium.woff2' },
  { url: 'https://github.com/rsms/inter/raw/master/docs/font-files/Inter-SemiBold.woff2', name: 'Inter-SemiBold.woff2' },
  { url: 'https://github.com/rsms/inter/raw/master/docs/font-files/Inter-Bold.woff2', name: 'Inter-Bold.woff2' },
  { url: 'https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/webfonts/JetBrainsMono-Regular.woff2', name: 'JetBrainsMono-Regular.woff2' },
  { url: 'https://github.com/notofonts/devanagari/raw/main/fonts/NotoSansDevanagari/unhinted/ttf/NotoSansDevanagari-Regular.ttf', name: 'NotoSansDevanagari-Regular.ttf' }
];

const dir = path.join(__dirname, 'client', 'public', 'fonts');
fs.mkdirSync(dir, { recursive: true });

function download(url, dest) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return download(res.headers.location, dest).then(resolve).catch(reject);
      }
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', reject);
  });
}

async function main() {
  for (const font of fonts) {
    console.log(`Downloading ${font.name}...`);
    await download(font.url, path.join(dir, font.name));
  }
  console.log('Done!');
}
main();
