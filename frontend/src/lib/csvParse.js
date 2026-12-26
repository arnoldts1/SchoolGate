// Spreadsheet text comes from Excel / Google Sheets "Save as CSV", so the
// delimiter can be a comma, semicolon or tab and cells may be quoted.
export function detectDelimiter(text) {
  const firstLine = String(text || '').split(/\r?\n/).find((line) => line.trim()) || '';
  let best = ',';
  let bestCount = 0;
  [',', ';', '\t', '|'].forEach((candidate) => {
    const count = firstLine.split(candidate).length - 1;
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  });
  return best;
}

export function parseSpreadsheetText(raw) {
  const text = String(raw || '').replace(/^\uFEFF/, '');
  const delimiter = detectDelimiter(text);
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }

  const filled = rows.filter((cells) => cells.some((cell) => String(cell).trim() !== ''));
  const headers = (filled.shift() || []).map((header, index) => String(header).trim() || `Column ${index + 1}`);
  return { delimiter, headers, rows: filled };
}