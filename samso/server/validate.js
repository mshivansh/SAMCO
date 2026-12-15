'use strict';
// Declarative body validation. Schema: { field: { type, required, min, max, values, trim } }
// types: string | int | bool | enum | iso | stringArray | enumArray

class ApiError extends Error {
  constructor(status, code, message, fields) { super(message); this.status = status; this.code = code; this.fields = fields; }
}

function validate(body, schema) {
  const out = {}, fields = {};
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'invalid_body', 'Request body must be a JSON object');
  }
  for (const [k, r] of Object.entries(schema)) {
    let v = body[k];
    if (v === undefined || v === null || v === '') {
      if (r.required) fields[k] = 'Required';
      else if (r.default !== undefined) out[k] = r.default;
      continue;
    }
    switch (r.type) {
      case 'string':
        if (typeof v !== 'string') { fields[k] = 'Must be text'; break; }
        v = v.trim();
        if (r.min && v.length < r.min) fields[k] = `At least ${r.min} characters`;
        else if (v.length > (r.max || 500)) fields[k] = `At most ${r.max || 500} characters`;
        else if (r.pattern && !r.pattern.test(v)) fields[k] = r.patternMsg || 'Invalid format';
        else out[k] = v;
        break;
      case 'int':
        if (!Number.isInteger(v)) { fields[k] = 'Must be a whole number'; break; }
        if ((r.min !== undefined && v < r.min) || (r.max !== undefined && v > r.max)) fields[k] = `Must be between ${r.min} and ${r.max}`;
        else out[k] = v;
        break;
      case 'number':
        if (typeof v !== 'number' || !Number.isFinite(v)) fields[k] = 'Must be a number';
        else if (v < r.min || v > r.max) fields[k] = `Must be between ${r.min} and ${r.max}`;
        else out[k] = v;
        break;
      case 'intArray':
        if (!Array.isArray(v) || v.length !== r.length || v.some((x) => !Number.isInteger(x) || x < r.min || x > r.max)) fields[k] = `Provide ${r.length} answers, each ${r.min}-${r.max}`;
        else out[k] = v;
        break;
      case 'bool':
        if (typeof v !== 'boolean') fields[k] = 'Must be true or false'; else out[k] = v;
        break;
      case 'enum':
        if (!r.values.includes(v)) fields[k] = `Must be one of: ${r.values.join(', ')}`; else out[k] = v;
        break;
      case 'iso':
        if (typeof v !== 'string' || Number.isNaN(Date.parse(v))) fields[k] = 'Must be an ISO date-time'; else out[k] = new Date(v).toISOString();
        break;
      case 'enumArray':
        if (!Array.isArray(v) || v.some((x) => !r.values.includes(x))) fields[k] = `Must be a list of: ${r.values.join(', ')}`;
        else out[k] = [...new Set(v)];
        break;
      default: throw new Error('bad schema type ' + r.type);
    }
  }
  if (Object.keys(fields).length) throw new ApiError(400, 'validation_failed', 'Please fix the highlighted fields', fields);
  return out;
}

module.exports = { validate, ApiError };
