/**
 * Подготовка dist/ к публикации на GitHub Pages.
 *
 * GitHub Pages не поддерживает SPA-fallback на уровне сервера, поэтому
 * index.html копируется в 404.html: любой неизвестный путь (например, /admin
 * или /repo/admin) отдаёт приложение, а оно само решает, что показать.
 * Файл .nojekyll отключает Jekyll, который иначе игнорирует файлы и папки,
 * начинающиеся с подчёркивания (в сборке лежит public/_redirects).
 *
 * Скрипт идемпотентен и запускается после `vite build`: npm run build:pages
 */
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const index = join(dist, 'index.html');

if (!existsSync(index)) {
  console.error('prepare-pages: dist/index.html не найден — сначала выполните npm run build');
  process.exit(1);
}

copyFileSync(index, join(dist, '404.html'));
writeFileSync(join(dist, '.nojekyll'), '');
console.log('prepare-pages: dist/404.html и dist/.nojekyll готовы');
