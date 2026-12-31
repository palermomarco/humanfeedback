// Builds the extension, then the Mac app that carries it, signed ad hoc: node extension/safari/build.mjs
// Xcode's own files go to a temporary folder that is removed. The app is extension/dist/humanfeedback.app.
// To prepare a store upload: DEVELOPMENT_TEAM=<team id> BUILD=<number> node extension/safari/build.mjs project
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, manifest } from '../build.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const dist = join(here, '..', 'dist');
const project = join(here, 'app', 'humanfeedback.xcodeproj');
const { DEVELOPMENT_TEAM = '', BUILD = '1' } = process.env;

const { out } = build('safari');
// The Xcode project reads these from here, so the version has one source and a team id never enters the repository.
writeFileSync(join(dist, 'safari.xcconfig'), `MARKETING_VERSION = ${manifest('safari').version}
CURRENT_PROJECT_VERSION = ${BUILD}
DEVELOPMENT_TEAM = ${DEVELOPMENT_TEAM}
`);

if (process.argv[2] === 'project') {
  console.log(project);
} else {
  const derived = mkdtempSync(join(tmpdir(), 'humanfeedback-safari-'));
  const app = join(dist, 'humanfeedback.app');
  try {
    execFileSync('xcodebuild', ['install', '-quiet', '-project', project, '-scheme', 'humanfeedback', '-configuration', 'Release',
      '-destination', 'generic/platform=macOS', '-derivedDataPath', derived, `DSTROOT=${join(derived, 'root')}`, 'INSTALL_PATH=/',
      'CODE_SIGN_IDENTITY=-', 'CODE_SIGN_STYLE=Manual', 'DEVELOPMENT_TEAM='], { stdio: 'inherit' });
    const built = join(derived, 'root', 'humanfeedback.app');
    execFileSync('codesign', ['--verify', '--deep', '--strict', built], { stdio: 'inherit' });
    // Every file of the extension is in the app, and nothing else: the Xcode project lists them by name.
    execFileSync('diff', ['-r', out, join(built, 'Contents/PlugIns/humanfeedback Extension.appex/Contents/Resources')], { stdio: 'inherit' });
    rmSync(app, { recursive: true, force: true });
    cpSync(built, app, { recursive: true, verbatimSymlinks: true });
    console.log(app);
  } finally {
    rmSync(derived, { recursive: true, force: true });
  }
}
