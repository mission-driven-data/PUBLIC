/* Reads CSV text, the way Excel writes it. */
"use strict";

// Turns the bytes of a CSV file into text. Excel's "CSV UTF-8" is the right way to save; its plain
// "CSV" uses an older Windows alphabet, and reading that as UTF-8 would garble curly quotes and accents.
function decodeCsvBytes(bytes) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// Splits CSV text into rows, each a list of cells. A cell in "quote marks" can hold commas and
// line breaks; a quote mark inside one is written twice ("").
function splitCsvRows(csvText, fileName) {
  const text = csvText.replace(/\r\n?/g, "\n");
  const rows = [];
  let row = [];
  let cell = "";
  let insideQuotes = false;
  let quotesClosed = false;   // this cell's closing quote mark has been read

  function endCell() {
    row.push(cell.trim());
    cell = "";
    quotesClosed = false;
  }
  function endRow() {
    endCell();
    rows.push(row);
    row = [];
  }

  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (insideQuotes) {
      if (character !== '"') {
        cell += character;
      } else if (text[i + 1] === '"') {
        cell += '"';
        i++;   // the second quote mark of the pair
      } else {
        insideQuotes = false;
        quotesClosed = true;
      }
    } else if (character === ",") {
      endCell();
    } else if (character === "\n") {
      endRow();
    } else if (quotesClosed && character.trim() !== "") {
      // Carrying on here would run this cell into the next one and could lose a resource unnoticed
      throw new Error(fileName + ", row " + (rows.length + 1) + ": a quote mark is missing or out of place.");
    } else if (character === '"' && cell === "") {
      insideQuotes = true;
    } else {
      cell += character;
    }
  }

  if (insideQuotes) throw new Error(fileName + ": a quote mark is opened but never closed.");
  if (cell !== "" || row.length > 0) endRow();   // a last line with no line break after it
  return rows;
}

// Turns CSV text into one object per row, named by the column headings: { id: "R01", title: ... }.
// rowNumber is the row as Excel numbers it, for error messages.
function parseCsv(csvText, fileName, requiredColumns) {
  const [headings = [], ...rows] = splitCsvRows(csvText, fileName);
  const columns = headings.map((heading) => heading.toLowerCase());

  for (const column of requiredColumns) {
    if (!columns.includes(column)) throw new Error(fileName + ': the column "' + column + '" is missing.');
  }

  const records = [];
  rows.forEach((cells, index) => {
    const rowNumber = index + 2;   // row 1 is the headings
    if (cells.every((cell) => cell === "")) return;   // Excel often leaves blank rows at the end
    if (cells.slice(columns.length).some((cell) => cell !== "")) {
      throw new Error(fileName + ", row " + rowNumber + ": there are more cells than columns. " +
        "Text with a comma in it needs quote marks around it (Excel adds them for you).");
    }
    const record = { rowNumber };
    columns.forEach((column, position) => { record[column] = cells[position] ?? ""; });
    records.push(record);
  });
  return records;
}
