// Level checks shared by scripts/validate-levels.js and the level editor (editor/).
// No imports, so it runs in Node and in the browser.
//
// Every error is { path, message, target }:
//   path    – where the problem is, e.g. "pegs[3].color" or "(root)"
//   message – what is wrong
//   target  – { kind: 'pegs' | 'lines' | 'dots', index } when the error belongs to one object, else null
// `${path} ${message}` is the one-line form the CLI prints.

const targetOf = (kind, index) => ({ kind, index });

/** Turns Ajv errors into level errors. */
export function formatAjvErrors(ajvErrors) {
  return (ajvErrors ?? []).map((e) => {
    const parts = e.instancePath.split('/').slice(1);
    const path =
      parts
        .map((p) => (/^\d+$/.test(p) ? `[${p}]` : `.${p}`))
        .join('')
        .replace(/^\./, '') || '(root)';
    const detail = e.params?.additionalProperty ? ` '${e.params.additionalProperty}'` : '';
    const target =
      ['pegs', 'lines', 'dots'].includes(parts[0]) && /^\d+$/.test(parts[1] ?? '')
        ? targetOf(parts[0], Number(parts[1]))
        : null;
    return { path, message: `${e.message}${detail}`, target };
  });
}

/**
 * Checks JSON Schema can't express. Assumes the level already passes the schema.
 * - every peg color is at most max_colors
 * - every point is inside 0..width, 0..height
 * - no line has zero length
 * - a curved line's control point is inside the level
 * (dots are points, so they must be inside the level too)
 */
export function checkLevelRules(level) {
  const errors = [];
  const { width, height, max_colors } = level;
  const outside = (x, y) => x < 0 || x > width || y < 0 || y > height;
  const where = (x, y) => `(${x}, ${y}) is outside the level (0..${width}, 0..${height})`;

  level.pegs.forEach((peg, i) => {
    const path = `pegs[${i}]`;
    const target = targetOf('pegs', i);
    if (outside(peg.x, peg.y)) errors.push({ path, message: where(peg.x, peg.y), target });
    if (peg.color > max_colors) {
      errors.push({ path: `${path}.color`, message: `${peg.color} > max_colors ${max_colors}`, target });
    }
  });

  level.lines.forEach((line, i) => {
    const path = `lines[${i}]`;
    const target = targetOf('lines', i);
    if (outside(line.x1, line.y1)) errors.push({ path, message: `start ${where(line.x1, line.y1)}`, target });
    if (outside(line.x2, line.y2)) errors.push({ path, message: `end ${where(line.x2, line.y2)}`, target });
    if (line.x1 === line.x2 && line.y1 === line.y2) {
      errors.push({ path, message: 'has zero length', target });
    }
    if ((line.cx === undefined) !== (line.cy === undefined)) {
      errors.push({ path, message: 'needs both cx and cy for a curve, or neither', target });
    } else if (line.cx !== undefined && outside(line.cx, line.cy)) {
      errors.push({ path, message: `control point ${where(line.cx, line.cy)}`, target });
    }
  });

  (level.dots ?? []).forEach((dot, i) => {
    if (outside(dot.x, dot.y)) errors.push({ path: `dots[${i}]`, message: where(dot.x, dot.y), target: targetOf('dots', i) });
  });

  return errors;
}

/**
 * Full validation with a compiled Ajv validator for level.schema.json.
 * Rule checks run only once the schema passes, since they assume its shape.
 */
export function validateLevel(validateSchema, level) {
  if (!validateSchema(level)) return formatAjvErrors(validateSchema.errors);
  return checkLevelRules(level);
}
