import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const venvPython = path.join(cwd, '.venv', 'bin', 'python');
const isWindows = process.platform === 'win32';
const pythonCmd = isWindows
  ? (fs.existsSync(venvPython) ? venvPython : 'python')
  : (fs.existsSync(venvPython) ? venvPython : 'python3');
const backendPort = process.env.BACKEND_PORT || '8001';

let backendProc;
try {
  backendProc = spawn(
    pythonCmd,
    ['-m', 'uvicorn', 'backend.main:app', '--host', '127.0.0.1', '--port', backendPort],
    { cwd, stdio: 'inherit' }
  );
} catch (err) {
  console.error(`Failed to start backend with Python executable "${pythonCmd}": ${err.message}`);
  process.exit(1);
}

backendProc.on('error', (err) => {
  console.error(`Backend process error with "${pythonCmd}": ${err.message}`);
  if (!shuttingDown) {
    shutdown(1);
  }
});

const viteBin = path.join(cwd, 'node_modules', '.bin', 'vite');
const viteCliJs = path.join(cwd, 'node_modules', 'vite', 'bin', 'vite.js');

let frontendCmd, frontendArgs;
if (isWindows && fs.existsSync(viteCliJs)) {
  frontendCmd = process.execPath;
  frontendArgs = [viteCliJs, '--port=3000', '--host=127.0.0.1'];
} else {
  frontendCmd = viteBin;
  frontendArgs = ['--port=3000', '--host=0.0.0.0'];
}

let frontendProc;
try {
  frontendProc = spawn(frontendCmd, frontendArgs, { cwd, stdio: 'inherit' });
} catch (err) {
  console.error(`Failed to start frontend with "${frontendCmd}": ${err.message}`);
  process.exit(1);
}

frontendProc.on('error', (err) => {
  console.error(`Frontend process error with "${frontendCmd}": ${err.message}`);
  if (!shuttingDown) {
    shutdown(1);
  }
});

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
