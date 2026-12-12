import Papa, { type ParseError } from 'papaparse';

export function parseCsvToObjects<T extends Record<string, string>>(
  text: string,
  delimiter?: ','
) {
  const withoutBom = text.replace(/^\uFEFF/, '');
  const normalizedText = delimiter ? withoutBom : withoutBom.replace(
    /"(?:[^"]|"")*"|，/g,
    (cell) => cell === '，' ? ',' : cell
  );

  const result = Papa.parse<T>(normalizedText, {
    delimiter,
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

export function serializeCsv<T extends object>(
  rows: T[],
  columns: Array<{ key: keyof T; label: string }>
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

  return `\uFEFF${Papa.unparse(normalizedRows)}`;
}
