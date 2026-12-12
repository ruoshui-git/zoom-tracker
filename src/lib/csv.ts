import Papa, { type ParseError } from 'papaparse';

export function parseCsvToObjects<T extends Record<string, string>>(
  text: string,
  delimiter?: ','
) {
  const withoutBom = text.replace(/^\uFEFF/, '');
  const result = Papa.parse<T>(withoutBom, {
    delimiter: delimiter ?? detectDelimiter(withoutBom),
    header: true,
    skipEmptyLines: 'greedy',
  });

  if (result.errors.length > 0) {
    throw new Error(
      result.errors.map((error: ParseError) => error.message).join('; ')
    );
  }

  return result.data;
}

function detectDelimiter(text: string): ',' | '，' {
  const options = { preview: 1, skipEmptyLines: 'greedy' as const };
  const comma = Papa.parse<string[]>(text, { ...options, delimiter: ',' });
  if (!comma.errors.length && (comma.data[0]?.length ?? 0) > 1) return ',';
  const fullwidth = Papa.parse<string[]>(text, { ...options, delimiter: '，' });
  return !fullwidth.errors.length && (fullwidth.data[0]?.length ?? 0) > 1 ? '，' : ',';
}

export function serializeCsv<T extends object>(
  rows: T[],
  columns: Array<{ key: keyof T; label: string }>,
  options?: { quoteFullwidthComma?: boolean }
) {
  if (rows.length === 0) {
    return `\uFEFF${Papa.unparse({
      fields: columns.map((column) => column.label),
      data: [],
    })}`;
  }

  const normalizedRows = rows.map((row) => {
    const output: Record<string, string> = {};
    for (const column of columns) {
      const value = row[column.key];
      output[column.label] =
        value === undefined || value === null ? '' : String(value);
    }
    return output;
  });

  return `\uFEFF${Papa.unparse(normalizedRows, {
    quotes: options?.quoteFullwidthComma ? (value: string) => value.includes('，') : false,
  })}`;
}
