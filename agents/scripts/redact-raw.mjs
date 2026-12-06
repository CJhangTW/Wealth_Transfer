import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { redactPiiText } from '../../site/js/domain/pii-gateway.js';

export function redactFile(inputPath, outputPath) {
  const raw = fs.readFileSync(inputPath, 'utf8');
  const result = redactPiiText(raw);
  if (outputPath) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, result.redactedText, 'utf8');
  }
  return result;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const [, , inPath, outPath] = process.argv;
  if (!inPath) {
    console.error('用法：node agents/scripts/redact-raw.mjs <輸入檔路徑> [輸出檔路徑]');
    process.exit(1);
  }
  const res = redactFile(inPath, outPath);
  if (!outPath) {
    process.stdout.write(res.redactedText);
  } else {
    console.log(`本機預脫敏完成：共遮罩 ${res.redactions.length} 筆敏感個資 → ${outPath}`);
  }
}
