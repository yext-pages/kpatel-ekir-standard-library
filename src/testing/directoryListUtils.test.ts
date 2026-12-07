import { describe, expect, it } from "vitest";
import {
  getLetterKey,
  getLetterSectionId,
  groupByLetter,
  matchesSearchQuery,
} from "../library/shared/sectionSupport/directory/directoryListUtils.ts";
import {
  getSortedDirectoryChildren,
  sortByEventDate,
} from "../library/shared/sectionSupport/directory/directoryChildReference.tsx";

describe("directory list search", () => {
  it("matches case- and diacritic-insensitively", () => {
    expect(matchesSearchQuery("Köln", "kol")).toBe(true);
    expect(matchesSearchQuery("Düsseldorf", "DUSS")).toBe(true);
    expect(matchesSearchQuery("Großenbaum", "grossen")).toBe(true);
    expect(matchesSearchQuery("Aachen", "bonn")).toBe(false);
    expect(matchesSearchQuery("Aachen", "  ")).toBe(true);
  });

  it("groups labels by their base letter", () => {
    expect(getLetterKey("Ägidienberg")).toBe("A");
    expect(getLetterKey("über")).toBe("U");
    expect(getLetterKey("1. Stadtbezirk")).toBe("#");

    const groups = groupByLetter(
      ["Bonn", "Aachen", "Ägidienberg", "Essen", "3-Ort"],
      (label) => label
    );
    expect(groups).toEqual([
      { letter: "A", items: ["Aachen", "Ägidienberg"] },
      { letter: "B", items: ["Bonn"] },
      { letter: "E", items: ["Essen"] },
      { letter: "#", items: ["3-Ort"] },
    ]);
    expect(getLetterSectionId("A")).toBe("directory-letter-a");
    expect(getLetterSectionId("#")).toBe("directory-letter-other");
  });
});

describe("directory event date sorting", () => {
  const now = new Date(2026, 11, 7, 12, 0);
  const event = (id: string, name: string, start?: string) => ({
    id,
    name,
    slug: id,
    ...(start ? { time: { start, end: start } } : {}),
  });

  it("puts upcoming events first, then recent past events, then undated", () => {
    const sorted = sortByEventDate(
      [
        event("a", "Abendmahl", "2026-12-24T18:00"),
        event("b", "Bibelkreis", "2026-12-01T10:00"),
        event("c", "Chorprobe"),
        event("d", "Durchgehend", "2026-12-07T09:00"),
        event("e", "Erntedank", "2026-11-01T10:00"),
        event("f", "Frühandacht", "2026-12-24T07:00"),
        event("g", "Gottesdienst", "2026-12-24T18:00"),
      ],
      now
    );
    expect(sorted.map((child) => child.id)).toEqual([
      "d", // today
      "f",
      "a", // same start as "g": alphabetical
      "g",
      "b", // most recent past event
      "e",
      "c", // no start date
    ]);
  });

  it("only sorts by date when children carry a start date", () => {
    const sorted = getSortedDirectoryChildren([
      { name: "Beta", slug: "beta", address: {} },
      { name: "Alpha", slug: "alpha", address: {} },
    ]);
    expect(sorted.map((child) => child.name)).toEqual(["Alpha", "Beta"]);
  });
});
