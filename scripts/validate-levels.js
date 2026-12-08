// Validates level files against src/levels/level.schema.json, then runs the
// checks JSON Schema can't express (colors vs max_colors, bounds, zero-length lines).
// The checks live in src/levels/level-rules.js, shared with the level editor.
//
// Usage:
//   npm run validate-levels                     # every src/levels/*.json
//   node scripts/validate-levels.js a.json b.json
//
// Exits with code 1 if any file is invalid.

import { readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { validateLevel } from '../src/levels/level-rules.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const levelsDir = join(root, 'src', 'levels');
const schemaPath = join(levelsDir, 'level.schema.json');

const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
const validateSchema = new Ajv2020({ allErrors: true }).compile(schema);

function validateFile(file) {
  let level;
  try {
    level = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    return [`cannot read or parse: ${err.message}`];
  }
  return validateLevel(validateSchema, level).map((e) => `${e.path} ${e.message}`);
}

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(levelsDir)
      .filter((f) => f.endsWith('.json') && f !== basename(schemaPath))
      .sort()
      .map((f) => join(levelsDir, f));

if (files.length === 0) {
  console.log('No level files found.');
  process.exit(0);
}

let failed = 0;
for (const file of files) {
  const errors = validateFile(file);
  const name = basename(file);
  if (errors.length === 0) {
    console.log(`OK    ${name}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}`);
    for (const e of errors) console.log(`      ${e}`);
  }
}

console.log(`\n${files.length - failed}/${files.length} level(s) valid.`);
process.exit(failed ? 1 : 0);
