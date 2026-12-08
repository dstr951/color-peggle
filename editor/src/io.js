// Schema access, validation, opening and exporting level files.

import Ajv2020 from 'ajv/dist/2020.js';
import schema from '../../src/levels/level.schema.json';
import { formatAjvErrors, validateLevel } from '../../src/levels/level-rules.js';

export { schema };

const validateSchema = new Ajv2020({ allErrors: true }).compile(schema);

/** Schema errors plus the extra rules (colors, bounds, zero-length lines). */
export const validate = (level) => validateLevel(validateSchema, level);

/** Schema errors only. */
export function schemaErrors(level) {
  return validateSchema(level) ? [] : formatAjvErrors(validateSchema.errors);
}

// ---- schema helpers -------------------------------------------------------

const lookup = (ref) =>
  ref
    .replace(/^#\//, '')
    .split('/')
    .reduce((node, key) => node[key], schema);

/** Follows $ref, merging the referencing node's own keys on top. */
export function resolve(node) {
  if (!node?.$ref) return node ?? {};
  const { $ref, ...rest } = node;
  return { ...resolve(lookup($ref)), ...rest };
}

/** The schema definition of one object in `pegs` or `lines`. */
export const objectDef = (kind) => resolve(schema.properties[kind].items);

/** [{ name, type, required, ... }] for every property of a schema object. */
export function fieldsOf(def) {
  const required = def.required ?? [];
  return Object.entries(def.properties ?? {}).map(([name, prop]) => ({
    ...resolve(prop),
    name,
    required: required.includes(name),
  }));
}

// ---- open -----------------------------------------------------------------

/** Returns { level } or { errors: string[] }. Only schema errors block opening. */
export function parseLevelText(text) {
  let data;
  try {
    data = JSON.parse(text.replace(/^﻿/, ''));
  } catch (err) {
    return { errors: [`Not valid JSON: ${err.message}`] };
  }
  const errors = schemaErrors(data);
  if (errors.length) return { errors: errors.map((e) => `${e.path} ${e.message}`) };
  const { $schema, ...level } = data;
  return { level };
}

// ---- export ---------------------------------------------------------------

const SCHEMA_REF = './level.schema.json';

/** One object on one line, keys in schema order. */
function inline(obj, def) {
  const known = Object.keys(def.properties ?? {}).filter((k) => k in obj);
  const rest = Object.keys(obj).filter((k) => !known.includes(k));
  const parts = [...known, ...rest].map((k) => `${JSON.stringify(k)}: ${JSON.stringify(obj[k])}`);
  return `{ ${parts.join(', ')} }`;
}

/** Formats a level like the hand-written examples: top-level keys in schema order, one object per line. */
export function formatLevel(level) {
  const data = { $schema: SCHEMA_REF, ...level };
  const entries = Object.keys(schema.properties)
    .filter((k) => k in data)
    .map((k) => {
      const value = data[k];
      const prop = schema.properties[k];
      if (prop.type === 'array' && Array.isArray(value)) {
        if (value.length === 0) return `  ${JSON.stringify(k)}: []`;
        const def = resolve(prop.items);
        return `  ${JSON.stringify(k)}: [\n${value.map((item) => `    ${inline(item, def)}`).join(',\n')}\n  ]`;
      }
      return `  ${JSON.stringify(k)}: ${JSON.stringify(value)}`;
    });
  return `{\n${entries.join(',\n')}\n}\n`;
}

export function download(text, fileName) {
  const name = /\.json$/i.test(fileName) ? fileName : `${fileName || 'level'}.json`;
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
