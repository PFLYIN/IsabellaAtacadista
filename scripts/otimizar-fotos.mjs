// ============================================================
//  npm run fotos
//  Diminui fotos muito grandes dentro de src/produtos/ (máx. 1600px)
//  e converte .png/.webp/.jpeg para .jpg. Rode depois de colocar fotos novas.
//  (O site já gera versões leves AVIF/WebP sozinho; isto só deixa o
//   repositório mais leve e o build mais rápido.)
// ============================================================
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve('src/produtos');
const MAX = 1600;
let mexidas = 0;

function* fotos(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* fotos(p);
    else if (/\.(jpe?g|png|webp)$/i.test(e.name)) yield p;
  }
}

for (const arq of fotos(RAIZ)) {
  const meta = await sharp(arq).metadata();
  const grande = Math.max(meta.width ?? 0, meta.height ?? 0) > MAX;
  const naoJpg = !/\.jpg$/.test(arq);
  const pesada = fs.statSync(arq).size > 600 * 1024;
  if (!grande && !naoJpg && !pesada) continue;
  const destino = arq.replace(/\.(jpe?g|png|webp)$/i, '.jpg');
  const buf = await sharp(arq).rotate()
    .resize({ width: MAX, height: MAX, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  if (destino !== arq) fs.unlinkSync(arq);
  fs.writeFileSync(destino, buf);
  mexidas++;
  console.log('otimizada:', path.relative(RAIZ, destino), `${Math.round(buf.length / 1024)} KB`);
}
console.log(mexidas ? `\n${mexidas} foto(s) otimizada(s).` : 'Todas as fotos já estão leves.');
