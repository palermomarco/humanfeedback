// Builds extension/dist/<browser>/ and a zip of it. Usage: node extension/build.mjs [chrome|firefox|safari ...]
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = (...path) => readFileSync(join(here, ...path), 'utf8');
export const BROWSERS = ['chrome', 'firefox', 'safari'];

// Exactly one match, or the build stops: src/overlay.js changed and the rule below needs a look.
function replaceOnce(text, pattern, replacement) {
  const found = text.match(new RegExp(pattern.source, `${pattern.flags}g`))?.length ?? 0;
  if (found !== 1) throw new Error(`Expected one match for ${pattern} in src/overlay.js, found ${found}`);
  return text.replace(pattern, () => replacement);
}

// Content scripts are not ES modules, so overlay.js and launcher.js become the body of one function.
export function contentScript() {
  let overlay = read('..', 'src', 'overlay.js').replace(/^export (?=(async )?(function|const) )/gm, '');
  // The launcher starts the overlay, not the import.
  overlay = replaceOnce(overlay, /^if \(typeof document !== 'undefined'\) \{\n[\s\S]*?^\}\n/m, '');
  // The page's data-review-* attributes (telemetry, endpoint, activation) are not instructions for the extension.
  overlay = replaceOnce(overlay, /^function findScript\(doc\) \{\n[\s\S]*?^\}\n/m, 'function findScript() { return null; }\n');
  if (/^(import|export)\b/m.test(overlay)) throw new Error('src/overlay.js has an import or export the build does not handle');
  return `(() => {
'use strict';
if (globalThis.humanfeedbackToggle) { globalThis.humanfeedbackToggle(); return; }

// src/overlay.js
${overlay}
// extension/src/launcher.js
${read('src', 'launcher.js')}})();
`;
}

export const manifest = (browser) => ({ ...JSON.parse(read('manifest.base.json')), ...JSON.parse(read(browser, 'manifest.json')) });

export function build(browser) {
  if (!BROWSERS.includes(browser)) throw new Error(`Unknown browser "${browser}". Use: ${BROWSERS.join(', ')}`);
  const out = join(here, 'dist', browser);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'src', '_locales'), join(out, '_locales'), { recursive: true });
  cpSync(join(here, 'src', 'icons'), join(out, 'icons'), { recursive: true, filter: (path) => !path.endsWith('.svg') });
  cpSync(join(here, 'src', 'background.js'), join(out, 'background.js'));
  cpSync(join(here, '..', 'LICENSE'), join(out, 'LICENSE'));
  writeFileSync(join(out, 'content.js'), contentScript());
  const json = manifest(browser);
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(json, null, 2)}\n`);
  const zip = join(here, 'dist', `humanfeedback-${browser}-${json.version}.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-q', '-X', '-r', zip, '.'], { cwd: out });
  return { out, zip };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const wanted = process.argv.slice(2);
  for (const browser of wanted.length ? wanted : BROWSERS) console.log(build(browser).out);
}
