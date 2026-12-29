import { copyFile, mkdir, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const files = [
  ['tesseract.js/dist/tesseract.min.js', 'ocr/tesseract.min.js'],
  ['tesseract.js/dist/tesseract.min.js.LICENSE.txt', 'ocr/tesseract.min.js.LICENSE.txt'],
  ['tesseract.js/dist/worker.min.js', 'ocr/worker.min.js'],
  ['tesseract.js/dist/worker.min.js.LICENSE.txt', 'ocr/worker.min.js.LICENSE.txt'],
  ['tesseract.js/LICENSE.md', 'ocr/TESSERACT_JS_LICENSE.md'],
  ['tesseract.js-core/tesseract-core-lstm.js', 'ocr/tesseract-core-lstm.js'],
  ['tesseract.js-core/tesseract-core-lstm.wasm', 'ocr/tesseract-core-lstm.wasm'],
  ['tesseract.js-core/LICENSE', 'ocr/LICENSE'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'ocr/eng.traineddata.gz'],
  ['pdfjs-dist/build/pdf.min.mjs', 'pdf/pdf.min.mjs'],
  ['pdfjs-dist/build/pdf.worker.min.mjs', 'pdf/pdf.worker.min.mjs'],
  ['pdfjs-dist/LICENSE', 'pdf/LICENSE']
];
for (const folder of ['ocr', 'pdf']) await mkdir(resolve(root, 'vendor', folder), { recursive: true });
for (const [from, to] of files) {
  const input = resolve(root, 'node_modules', from);
  if (!(await stat(input)).isFile()) throw new Error('Missing dependency file: ' + from);
  await copyFile(input, resolve(root, 'vendor', to));
}
console.log('Aset OCR dan PDF sedia digunakan.');
