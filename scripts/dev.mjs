import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const venvPython = path.join(cwd, '.venv', 'bin', 'python');
const pythonCmd = fs.existsSync(venvPython) ? venvPython : 'python3';
const backendPort = process.env.BACKEND_PORT || '8001';

const backendProc = spawn(
  pythonCmd,
  ['-m', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', backendPort],
  { cwd, stdio: 'inherit' }
);

const viteBin = path.join(cwd, 'node_modules', '.bin', 'vite');
const frontendProc = spawn(
  viteBin,
  ['--port=3000', '--host=0.0.0.0'],
  { cwd, stdio: 'inherit' }
);

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (!backendProc.killed) backendProc.kill('SIGTERM');
  if (!frontendProc.killed) frontendProc.kill('SIGTERM');
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

backendProc.on('exit', (code) => {
  if (!shuttingDown && code && code !== 0) {
    console.error(`Backend exited with code ${code}`);
  }
});

frontendProc.on('exit', (code) => {
  if (!shuttingDown) {
    shutdown(code ?? 0);
  }
});
