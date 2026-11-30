const fs = require('fs');
const https = require('https');

if (!fs.existsSync('public')) fs.mkdirSync('public');

function download(url, dest) {
  return new Promise((resolve) => {
    const options = {
      headers: {
        'User-Agent': 'RemotionDocumentaryBot/1.0'
      }
    };
    https.get(url, options, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return download(res.headers.location, dest).then(resolve);
      }
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log('Downloaded:', dest);
        resolve();
      });
    }).on('error', () => resolve());
  });
}

async function run() {
  console.log('Downloading HD video and photos...');
  await download(
    'https://googleapis.com',
    'public/stock1.mp4'
  );
  await download(
    'https://wikimedia.org',
    'public/photo1.jpg'
  );
  await download(
    'https://wikimedia.org',
    'public/photo2.jpg'
  );
  console.log('Done!');
}

run();
