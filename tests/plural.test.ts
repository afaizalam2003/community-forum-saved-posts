import { describe, expect, it } from "vitest";
import { formatSavesCount } from "@/lib/business/plural";

describe("formatSavesCount — en (one/other)", () => {
  it("uses 'other' for zero", () => {
    expect(formatSavesCount(0, "en")).toBe("0 saves");
  });

  it("uses 'one' for exactly one", () => {
    expect(formatSavesCount(1, "en")).toBe("1 save");
  });

  it("uses 'other' for two", () => {
    expect(formatSavesCount(2, "en")).toBe("2 saves");
  });

  it("uses 'other' for twelve", () => {
    expect(formatSavesCount(12, "en")).toBe("12 saves");
  });
});

describe("formatSavesCount — ar (six CLDR categories)", () => {
  it("resolves the CLDR category via the same Intl.PluralRules path", () => {
    const rules = new Intl.PluralRules("ar");
    expect(rules.select(0)).toBe("zero");
    expect(rules.select(1)).toBe("one");
    expect(rules.select(2)).toBe("two");
    expect(rules.select(3)).toBe("few");
    expect(rules.select(12)).toBe("many");
  });

  it("zero → dedicated zero form", () => {
    expect(formatSavesCount(0, "ar")).toBe("لا عمليات حفظ");
  });

  it("one → dual-free singular form", () => {
    expect(formatSavesCount(1, "ar")).toBe("عملية حفظ واحدة");
  });

  it("two → dual form", () => {
    expect(formatSavesCount(2, "ar")).toBe("عمليتا حفظ");
  });

  it("few (3–10) → plural with Arabic-Indic digits", () => {
    expect(formatSavesCount(3, "ar")).toBe("٣ عمليات حفظ");
  });

  it("many (11–99) → plural with Arabic-Indic digits", () => {
    expect(formatSavesCount(12, "ar")).toBe("١٢ عملية حفظ");
  });
});
