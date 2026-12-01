// 跨平台執行「next build」並帶上 BUILD_TARGET=static：
// package.json 原本用 `BUILD_TARGET=static next build`，這種寫法在
// Windows 的 cmd.exe / PowerShell 下不會設到環境變數，只能在 bash 下動。
import { spawnSync } from 'node:child_process';

const result = spawnSync('npx', ['next', 'build'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, BUILD_TARGET: 'static' },
});

process.exit(result.status ?? 1);
