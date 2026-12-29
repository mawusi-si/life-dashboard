const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Puts a change on top of a record. null removes a field, maps are merged, anything else is replaced.
export function merge(record, change) {
  if (change === null) return null;
  const out = { ...record };
  for (const [k, v] of Object.entries(change)) {
    if (v === null || v === undefined) delete out[k];
    else out[k] = isMap(v) ? merge(isMap(out[k]) ? out[k] : {}, v) : v;
  }
  return out;
}

// The change that takes a record back to how it was before.
export function undoOf(record, change) {
  if (!record) return null;
  if (change === null) return record;
  return Object.fromEntries(Object.entries(change).map(([k, v]) => {
    const old = record[k];
    return [k, isMap(v) && isMap(old) ? undoOf(old, v) : old ?? null];
  }));
}
