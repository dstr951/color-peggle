// Validates level files against src/levels/level.schema.json, then runs the
// checks JSON Schema can't express (colors vs max_colors, bounds, zero-length lines).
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

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const levelsDir = join(root, 'src', 'levels');
const schemaPath = join(levelsDir, 'level.schema.json');

const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
const validateSchema = new Ajv2020({ allErrors: true }).compile(schema);

function schemaErrors(level) {
  if (validateSchema(level)) return [];
  return validateSchema.errors.map((e) => {
    const path = e.instancePath
      .split('/')
      .slice(1)
      .map((p) => (/^\d+$/.test(p) ? `[${p}]` : `.${p}`))
      .join('')
      .replace(/^\./, '');
    const detail = e.params?.additionalProperty ? ` '${e.params.additionalProperty}'` : '';
    return `${path || '(root)'} ${e.message}${detail}`;
  });
}

function semanticErrors(level) {
  const errors = [];
  const { width, height, max_colors } = level;

  const checkPoint = (x, y, path) => {
    if (x < 0 || x > width || y < 0 || y > height) {
      errors.push(`${path} (${x}, ${y}) is outside the level (0..${width}, 0..${height})`);
    }
  };

  level.pegs.forEach((peg, i) => {
    const path = `pegs[${i}]`;
    checkPoint(peg.x, peg.y, path);
    if (peg.color > max_colors) {
      errors.push(`${path}.color ${peg.color} > max_colors ${max_colors}`);
    }
  });

  level.lines.forEach((line, i) => {
    const path = `lines[${i}]`;
    checkPoint(line.x1, line.y1, `${path} start`);
    checkPoint(line.x2, line.y2, `${path} end`);
    if (line.x1 === line.x2 && line.y1 === line.y2) {
      errors.push(`${path} has zero length`);
    }
  });

  return errors;
}

function validateFile(file) {
  let level;
  try {
    level = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    return [`cannot read or parse: ${err.message}`];
  }
  const errors = schemaErrors(level);
  // Semantic checks assume the basic shape is right, so run them only after the schema passes.
  return errors.length ? errors : semanticErrors(level);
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
