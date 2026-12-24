import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SITE_CONFIG } from '../packages/shared/src/site-config.ts';

const siteDist = resolve(process.cwd(), 'apps/site/dist');
if (!existsSync(siteDist)) {
  throw new Error('apps/site/dist not found. Run npm run build first.');
}

const PLACEHOLDER_PATTERNS = [
  /\[PENDIENTE:[^\]]+\]/g,
  /\[MARCA\]/g,
  /\[DOMINIO\]/g,
  /dominio-pendiente\.example/g,
  /Correo de contacto pendiente de verificación/g,
];

function collectHtml(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectHtml(full, out);
    else if (entry.endsWith('.html')) out.push(full);
  }
  return out;
}

const issues = [];
for (const file of collectHtml(siteDist)) {
  const rel = file.slice(siteDist.length).replace(/\\/g, '/');
  const html = readFileSync(file, 'utf8');
  for (const pat of PLACEHOLDER_PATTERNS) {
    const matches = html.match(pat);
    if (matches) {
      issues.push(
        `${rel}: unresolved owner placeholder(s): ${Array.from(new Set(matches)).join(', ')}`,
      );
    }
  }
}

const contactEmail =
  process.env.PUBLIC_CONTACT_EMAIL?.trim() || SITE_CONFIG.operator.contactEmail?.trim();
if (!contactEmail) {
  issues.push('Missing PUBLIC_CONTACT_EMAIL environment variable for /contacto/ & /aviso-legal/.');
}

if (issues.length > 0) {
  console.warn('[Launch Readiness Report] Outstanding owner-supplied dependencies:');
  for (const item of issues) console.warn(`  - ${item}`);
  if (process.argv.includes('--strict')) {
    process.exitCode = 1;
  }
} else {
  console.log('PASS: Production build contains zero unresolved owner placeholders.');
}
