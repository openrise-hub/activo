import { describe, expect, it } from "vitest";
import { neutralizeCsvCell, parseCsv, serializeCsv } from "../csv";

describe("CSV export and import safety", () => {
  it("neutralizes spreadsheet formula prefixes including leading whitespace", () => {
    expect(neutralizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(neutralizeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(neutralizeCsvCell("-10+2")).toBe("'-10+2");
    expect(neutralizeCsvCell("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(neutralizeCsvCell("  =HYPERLINK(\"https://x\")")).toBe(
      "'  =HYPERLINK(\"https://x\")"
    );
    expect(neutralizeCsvCell("\t=1+1")).toBe("'\t=1+1");
    expect(neutralizeCsvCell("\r=1+1")).toBe("'\r=1+1");
    expect(neutralizeCsvCell("Black Beans 1kg")).toBe("Black Beans 1kg");
  });

  it("serializes rows with RFC 4180 quoting and formula protection", () => {
    const csv = serializeCsv(
      ["sku", "name", "notes"],
      [
        ["SKU-1", "Corn Flour, 1kg", 'Pack of "10"'],
        ["SKU-2", "=2+2", "Normal"],
      ]
    );
    expect(csv).toBe(
      'sku,name,notes\r\nSKU-1,"Corn Flour, 1kg","Pack of ""10"""\r\nSKU-2,\'=2+2,Normal'
    );
  });

  it("parses quoted multiline CSV and enforces row limits", () => {
    const parsed = parseCsv(
      'sku,name,price\n"A-1","Rice, White",2.50\r\n"A-2","Oil ""Extra""",4.75'
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    expect(parsed.headers).toEqual(["sku", "name", "price"]);
    expect(parsed.rows).toEqual([
      ["A-1", "Rice, White", "2.50"],
      ["A-2", 'Oil "Extra"', "4.75"],
    ]);

    const overLimit = parseCsv("a\n1\n2\n3", { maxRows: 2 });
    expect(overLimit).toEqual({ ok: false, reason: "too_many_rows", maxRows: 2 });
  });
});
