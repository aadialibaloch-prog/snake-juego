import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateModes } from '../packages/shared/src/modes.schema.ts';

const modesPath = resolve(process.cwd(), 'packages/shared/src/modes.json');
const parsed = JSON.parse(readFileSync(modesPath, 'utf8'));
const issues = validateModes(parsed);

if (issues.length > 0) {
  console.error('Mode schema validation failed:');
  for (const issue of issues) {
    console.error(` - [${issue.modeId}.${issue.field}] ${issue.message}`);
  }
  process.exit(1);
}

console.log(`PASS: ${parsed.length} modes validated in packages/shared/src/modes.json.`);
