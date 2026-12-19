// Runs the Android project's Gradle wrapper on any OS: gradlew.bat on Windows,
// ./gradlew elsewhere, with android/ as the working directory. Gradle's exit
// status becomes this script's exit status.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export function gradleCommand(platform = process.platform) {
  return platform === 'win32'
    ? { cmd: 'gradlew.bat', shell: true }
    : { cmd: './gradlew', shell: false };
}

export function runGradle(args, platform = process.platform) {
  const androidDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'android');
  const { cmd, shell } = gradleCommand(platform);
  // Use the wrapper's absolute path: cmd.exe skips the working directory when
  // NoDefaultCurrentDirectoryInExePath is set. A .bat file can only be started
  // through cmd.exe; the arguments are Gradle task names from our own scripts.
  const wrapper = join(androidDir, cmd);
  const result = spawnSync(shell ? `"${wrapper}"` : wrapper, args, { cwd: androidDir, stdio: 'inherit', shell });
  if (result.error) {
    process.stderr.write(`gradle: could not start ${cmd}: ${result.error.message}\n`);
    return 1;
  }
  return result.status ?? 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(runGradle(process.argv.slice(2)));
}
