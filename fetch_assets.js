const fs = require('fs');
const { execSync } = require('child_process');

if (!fs.existsSync('public')) fs.mkdirSync('public');

console.log('Generating guaranteed valid HD video and images via FFmpeg...');

// 1. Generate 6-second 1080p HD Dynamic Tech Motion Video (stock1.mp4)
execSync(
  `ffmpeg -y -f lavfi -i "gradients=s=1920x1080:d=6:r=30:c0=0x0f172a:c1=0x1e3a8a:c2=0x09090b:speed=0.05" -c:v libx264 -pix_fmt yuv420p public/stock1.mp4`
);

// 2. Generate High-Res HD Documentary Image 1 (photo1.jpg)
execSync(
  `ffmpeg -y -f lavfi -i "gradients=s=1920x1080:d=1:c0=0x31102f:c1=0x991b1b:c2=0x09090b" -frames:v 1 public/photo1.jpg`
);

// 3. Generate High-Res HD Documentary Image 2 (photo2.jpg)
execSync(
  `ffmpeg -y -f lavfi -i "gradients=s=1920x1080:d=1:c0=0x064e3b:c1=0x0f172a" -frames:v 1 public/photo2.jpg`
);

console.log('All media files generated successfully!');
