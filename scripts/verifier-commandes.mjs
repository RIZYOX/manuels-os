// Contrôle la syntaxe de tous les blocs de code des guides : bash, PowerShell et JSON.
// Les commandes ne sont jamais exécutées, seulement analysées.
import { readdir, readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const docs = new URL('../src/content/docs/', import.meta.url);
const blocs = [];
for (const f of await readdir(docs, { recursive: true })) {
  if (!f.endsWith('.mdx')) continue;
  const lignes = (await readFile(new URL(f.replaceAll('\\', '/'), docs), 'utf8')).split('\n');
  for (let i = 0; i < lignes.length; i++) {
    const m = lignes[i].match(/^(\s*)```(bash|powershell|json)\b/);
    if (!m) continue;
    const debut = i + 1;
    while (!/^\s*```\s*$/.test(lignes[++i]));
    blocs.push({ ou: `${f}:${debut}`, langue: m[2], code: lignes.slice(debut, i).map((l) => l.slice(l.startsWith(m[1]) ? m[1].length : 0)).join('\n') });
  }
}
const erreurs = [];
for (const b of blocs.filter((b) => b.langue === 'bash')) {
  const r = spawnSync('bash', ['-n'], { input: b.code + '\n', encoding: 'utf8' });
  if (r.error) throw r.error;
  if (r.status !== 0 || r.stderr) erreurs.push(`${b.ou} (bash) ${r.stderr.trim()}`);
}
for (const b of blocs.filter((b) => b.langue === 'json')) {
  try { JSON.parse(b.code); } catch { try { JSON.parse(`{${b.code}}`); } catch (e) { erreurs.push(`${b.ou} (json) ${e.message}`); } }
}
const ps = blocs.filter((b) => b.langue === 'powershell');
const tmp = await mkdtemp(join(tmpdir(), 'manuels-'));
try {
  await writeFile(join(tmp, 'blocs.json'), JSON.stringify(ps));
  await writeFile(join(tmp, 'analyser.ps1'), `param($Fichier)
$blocs = [IO.File]::ReadAllText($Fichier, [Text.Encoding]::UTF8) | ConvertFrom-Json
foreach ($b in $blocs) {
  $e = $null; $t = $null
  [void][Management.Automation.Language.Parser]::ParseInput($b.code, [ref]$t, [ref]$e)
  foreach ($x in $e) { "$($b.ou) (powershell) ligne $($x.Extent.StartLineNumber) : $($x.Message)" }
}`);
  const exe = process.platform === 'win32' ? 'powershell' : 'pwsh';
  const r = spawnSync(exe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(tmp, 'analyser.ps1'), join(tmp, 'blocs.json')], { encoding: 'utf8' });
  if (r.error || r.status !== 0) throw r.error ?? new Error(r.stderr);
  if (r.stdout.trim()) erreurs.push(r.stdout.trim());
} finally { await rm(tmp, { recursive: true }); }
if (erreurs.length) { console.error(erreurs.join('\n')); process.exit(1); }
console.log(`${blocs.length} blocs analysés (${ps.length} PowerShell) : syntaxe correcte.`);
