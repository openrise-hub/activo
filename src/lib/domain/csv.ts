export type CsvCellValue = string | number | boolean | null | undefined;

export interface ParseCsvOptions {
  readonly maxRows?: number;
  readonly maxCellsPerRow?: number;
}

export type ParseCsvResult =
  | {
      readonly ok: true;
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    }
  | {
      readonly ok: false;
      readonly reason: "empty_input" | "too_many_rows" | "too_many_columns" | "unclosed_quote";
      readonly maxRows?: number;
      readonly maxCellsPerRow?: number;
    };

const FORMULA_TRIGGER_PATTERN = /^[ \t\r\n]*[=+\-@\t\r]/;
const DEFAULT_MAX_ROWS = 5000;
const DEFAULT_MAX_CELLS = 64;

export function neutralizeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  const text = String(value);
  if (text.length === 0) {
    return "";
  }
  if (FORMULA_TRIGGER_PATTERN.test(text)) {
    return `'${text}`;
  }
  return text;
}

function escapeCsvCell(value: CsvCellValue): string {
  const safe = neutralizeCsvCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function serializeCsv(
  headers: readonly string[],
  rows: readonly (readonly CsvCellValue[])[]
): string {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}

interface ParserState {
  rows: string[][];
  currentRow: string[];
  currentCell: string;
  inQuotes: boolean;
}

function flushCell(state: ParserState): void {
  state.currentRow.push(state.currentCell);
  state.currentCell = "";
}

function flushRow(state: ParserState): void {
  flushCell(state);
  const hasContent =
    state.currentRow.length > 1 || (state.currentRow[0] ?? "").length > 0;
  if (hasContent) {
    state.rows.push(state.currentRow);
  }
  state.currentRow = [];
}

function stepUnquotedChar(state: ParserState, char: string, nextChar: string | undefined): number {
  if (char === '"') {
    state.inQuotes = true;
    return 1;
  }
  if (char === ",") {
    flushCell(state);
    return 1;
  }
  if (char === "\r" && nextChar === "\n") {
    flushRow(state);
    return 2;
  }
  if (char === "\n" || char === "\r") {
    flushRow(state);
    return 1;
  }
  state.currentCell += char;
  return 1;
}

function stepQuotedChar(state: ParserState, char: string, nextChar: string | undefined): number {
  if (char === '"' && nextChar === '"') {
    state.currentCell += '"';
    return 2;
  }
  if (char === '"') {
    state.inQuotes = false;
    return 1;
  }
  state.currentCell += char;
  return 1;
}

function finalizeParsedRows(state: ParserState, maxRows: number): ParseCsvResult {
  if (state.inQuotes) {
    return { ok: false, reason: "unclosed_quote" };
  }
  if (state.currentCell.length > 0 || state.currentRow.length > 0) {
    flushRow(state);
  }
  const [headers, ...rows] = state.rows;
  if (headers === undefined) {
    return { ok: false, reason: "empty_input" };
  }
  if (rows.length > maxRows) {
    return { ok: false, reason: "too_many_rows", maxRows };
  }
  return { ok: true, headers, rows };
}

function parseRawRows(input: string, maxRows: number, maxCells: number): ParseCsvResult {
  const state: ParserState = {
    rows: [],
    currentRow: [],
    currentCell: "",
    inQuotes: false,
  };
  let index = 0;
  while (index < input.length) {
    const char = input.charAt(index);
    const nextChar = index + 1 < input.length ? input.charAt(index + 1) : undefined;
    index += state.inQuotes
      ? stepQuotedChar(state, char, nextChar)
      : stepUnquotedChar(state, char, nextChar);
    if (state.currentRow.length > maxCells) {
      return { ok: false, reason: "too_many_columns", maxCellsPerRow: maxCells };
    }
    if (state.rows.length > maxRows + 1) {
      return { ok: false, reason: "too_many_rows", maxRows };
    }
  }
  return finalizeParsedRows(state, maxRows);
}

export function parseCsv(
  rawText: string,
  options: ParseCsvOptions = {}
): ParseCsvResult {
  const trimmed = rawText.replace(/^\uFEFF/, "");
  if (trimmed.trim().length === 0) {
    return { ok: false, reason: "empty_input" };
  }
  const maxRows = options.maxRows ?? DEFAULT_MAX_ROWS;
  const maxCells = options.maxCellsPerRow ?? DEFAULT_MAX_CELLS;
  return parseRawRows(trimmed, maxRows, maxCells);
}
