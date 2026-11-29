// Tiny JSON-schema checker for tool arguments. The model's arguments are untrusted input: anything that does not
// match the declared schema is rejected before a tool runs, and unknown keys are dropped.
export function validate(schema, args) {
  if (schema.type !== 'object') return 'schema must be an object';
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return 'arguments must be an object';
  const out = {};
  for (const [k, def] of Object.entries(schema.properties || {})) {
    const v = args[k];
    if (v === undefined || v === null) { if ((schema.required || []).includes(k)) return `missing required "${k}"`; continue; }
    if (def.type === 'string') { if (typeof v !== 'string') return `"${k}" must be text`; if (v.length > (def.maxLength ?? 300)) return `"${k}" is too long`; if (def.enum && !def.enum.includes(v)) return `"${k}" must be one of ${def.enum.join(', ')}`; if (def.pattern && !new RegExp(def.pattern).test(v)) return `"${k}" has the wrong format`; }
    else if (def.type === 'number') { if (typeof v !== 'number' || !Number.isFinite(v)) return `"${k}" must be a number`; if (def.minimum != null && v < def.minimum) return `"${k}" is too small`; if (def.maximum != null && v > def.maximum) return `"${k}" is too large`; }
    else if (def.type === 'integer') { if (!Number.isInteger(v)) return `"${k}" must be a whole number`; if (def.minimum != null && v < def.minimum) return `"${k}" is too small`; if (def.maximum != null && v > def.maximum) return `"${k}" is too large`; }
    else if (def.type === 'array') { if (!Array.isArray(v) || v.length > (def.maxItems ?? 8) || v.some(x => typeof x !== 'string' || x.length > 80)) return `"${k}" must be a short list of text`; }
    out[k] = v;
  }
  return { value: out };
}
