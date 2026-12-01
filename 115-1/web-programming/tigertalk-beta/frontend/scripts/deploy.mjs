// 建置靜態網站並複製進 backend/，取代原本只能在 bash 下跑的
// find / rm -rf / cp -r 版本，讓 Windows（學校的 XAMPP 環境）也能直接用。
//
// 保留 backend/ 裡的 api、lib、sql、config.php、config.example.php、
// .gitignore、uploads（使用者上傳的檔案，不能被部署清掉），其餘全部
// 換成這次建置出來的靜態網站。
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const frontendDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const backendDir = join(frontendDir, '..', 'backend');
const outDir = join(frontendDir, 'out');

const KEEP = new Set([
  'api',
  'lib',
  'sql',
  'config.php',
  'config.example.php',
  '.gitignore',
  'uploads',
]);

const build = spawnSync('npm', ['run', 'build:static'], {
  cwd: frontendDir,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (build.status !== 0) {
  process.exit(build.status ?? 1);
}

if (!existsSync(outDir)) {
  console.error(`找不到 ${outDir}，靜態匯出似乎失敗了。`);
  process.exit(1);
}

for (const entry of readdirSync(backendDir)) {
  if (!KEEP.has(entry)) {
    rmSync(join(backendDir, entry), { recursive: true, force: true });
  }
}

cpSync(outDir, backendDir, { recursive: true });

console.log('已將靜態網站複製到 backend/，可直接把整個 backend/ 資料夾放進 XAMPP 的 htdocs。');
