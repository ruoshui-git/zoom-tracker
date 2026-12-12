import Papa from 'papaparse';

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

  // Papa still parses with its default comma when a single-column file has no delimiter.
  const errors = result.errors.filter((error) => error.code !== 'UndetectableDelimiter');
  if (errors.length > 0) {
    throw new Error(errors.map((error) => error.message).join('; '));
  }

  return result.data;
}

function detectDelimiter(text: string): ',' | '，' | undefined {
  function headerHasMultipleCells(delimiter: ',' | '，') {
    let multiple = false;
    Papa.parse<string[]>(text, {
      delimiter,
      skipEmptyLines: 'greedy',
      step(header, parser) {
        multiple = !header.errors.length && header.data.length > 1;
        parser.abort();
      },
    });
    return multiple;
  }

  if (headerHasMultipleCells(',')) return ',';
  if (headerHasMultipleCells('，')) return '，';
  return undefined;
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
