import type { DatasetExample, DatasetUse } from '@neumae/contracts';
export const maxImportBytes = 64 * 1024;
export const maxImportRows = 25;
type Row = { input: string; output: string; explanation: string };
type Parsed = { ok: true; rows: Row[] } | { ok: false; error: string };
export const sampleCsv =
  'input,output,explanation\n"Explain a fictional concept A","Example answer A","Synthetic educational example"\n"Explain a fictional concept B","Example answer B","Synthetic educational example"';
function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    field = '',
    quoted = false,
    closed = false;
  const push = () => {
    row.push(field);
    field = '';
    closed = false;
  };
  const line = () => {
    push();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else field += c;
      continue;
    }
    if (c === '"') {
      if (field || closed) throw Error('Malformed CSV quoting.');
      quoted = true;
    } else if (c === ',') push();
    else if (c === '\n') {
      line();
    } else if (c === '\r' && text[i + 1] === '\n') {
      line();
      i++;
    } else {
      if (closed) throw Error('Malformed CSV quoting.');
      field += c;
    }
  }
  if (quoted) throw Error('Unclosed CSV quote.');
  if (field || row.length || closed) line();
  return rows;
}
function readRow(raw: unknown): Row {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw Error('Every row must be an object with input, output and explanation.');
  const r = raw as Record<string, unknown>;
  if (
    Object.keys(r).some((k) => !['input', 'output', 'explanation'].includes(k)) ||
    !['input', 'output', 'explanation'].every(
      (k) =>
        typeof r[k] === 'string' && String(r[k]).trim().length >= 1 && String(r[k]).length <= 1800,
    )
  )
    throw Error(
      'Every row needs text input, output and explanation (max 1,800 characters). Extra fields are not accepted.',
    );
  return { input: String(r.input), output: String(r.output), explanation: String(r.explanation) };
}
export function parseImport(text: string, format: string): Parsed {
  if (new TextEncoder().encode(text).length > maxImportBytes)
    return { ok: false, error: 'Use a fictional sample no larger than 64 KiB.' };
  try {
    let raw: unknown[];
    if (format === 'csv') {
      const [header, ...rows] = csvRows(text.replace(/^\uFEFF/, ''));
      if (
        !header ||
        header.join(',') !== 'input,output,explanation' ||
        rows.some((r) => r.length !== 3)
      )
        throw Error(
          'CSV must contain exactly input,output,explanation headers and three fields per row.',
        );
      raw = rows.map((r) => ({ input: r[0], output: r[1], explanation: r[2] }));
    } else if (format === 'json') {
      const data: unknown = JSON.parse(text);
      if (!Array.isArray(data)) throw Error('JSON must be an array of examples.');
      raw = data;
    } else if (format === 'jsonl')
      raw = text
        .split(/\r?\n/)
        .filter((l) => l.trim())
        .map((l) => JSON.parse(l) as unknown);
    else throw Error('Choose CSV, JSON or JSONL.');
    if (!raw.length || raw.length > maxImportRows) throw Error('Use 1–25 fictional example rows.');
    const rows = raw.map(readRow);
    return { ok: true, rows };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof SyntaxError
          ? 'Malformed JSON or JSONL.'
          : error instanceof Error
            ? error.message
            : 'Invalid file format.',
    };
  }
}
export function importedExample(
  row: Row,
  source: string,
  rights: DatasetExample['rights'],
  uses: DatasetUse[],
): DatasetExample {
  return { ...row, source, rights, permittedUses: uses };
}
