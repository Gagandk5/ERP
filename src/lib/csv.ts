export const STUDENT_CSV_HEADERS = [
  "roll_number",
  "full_name",
  "email",
  "phone",
  "guardian_name",
  "guardian_phone",
  "admission_date",
] as const;

export function getSampleStudentsCsv(): string {
  return [
    STUDENT_CSV_HEADERS.join(","),
    "2026CSE001,Aarav Sharma,aarav.sharma@college.edu,+919876543210,Rajesh Sharma,+919876543211,2026-08-01",
    '2026CSE002,"Meera, Nair",meera.nair@college.edu,+919876543220,Suresh Nair,+919876543221,2026-08-01',
  ].join("\n");
}

/**
 * Parses an RFC-4180 CSV string into raw string rows, supporting quoted fields,
 * escaped quotes (""), commas inside quotes, CRLF/LF newlines, and UTF-8 BOM.
 */
export function parseCsvRows(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField.trim());
      currentField = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") {
        i += 1;
      }
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}
