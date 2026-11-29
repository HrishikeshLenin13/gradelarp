import { describe, it, expect } from "vitest";
import Papa from "papaparse";
import { formatGrade } from "../src/lib/utils";
import { exportCsv, parseCsv, parseBackup } from "../src/lib/import-export";
import { createDemo } from "./fixtures/demo-data";
import {
  assignmentChanges,
  averageGrade,
  cumulativeGpa,
  semesterProgress,
} from "../src/lib/calculations";
import { defaultPolicy } from "../src/lib/model";
import { contrastRatio, readableAccent } from "../src/design-lab/contrast";
import { workspaceViewFromHash } from "../src/product/workspace-routes";
import { bellStatus, requiredFutureGpa } from "../src/product/engine";
import { connectionError } from "../src/hac/errors";
import type { Course } from "../src/lib/model";

const work = {
  id: "a",
  name: "Work",
  categoryId: "c",
  status: "graded",
  earned: 80,
  possible: 100,
} as const;
const course = {
  id: "c",
  mode: "points",
  credits: 1,
  level: "Regular",
  categories: [{ id: "c", weight: 100 }],
  assignments: [work],
} as unknown as Course;

describe("maintenance quality batch 01", () => {
  it("01 escapes spreadsheet formulas in manual CSV export", () => {
    const state = createDemo();
    state.courses[0].name = "=2+2";
    const rows = Papa.parse<Record<string, string>>(exportCsv(state.courses), {
      header: true,
    }).data;
    expect(rows[0].course).toBe("'=2+2");
  });

  it("02 treats non-finite grades as unknown when formatting", () => {
    expect(formatGrade(null)).toBe("—");
    for (const grade of [NaN, Infinity, -Infinity])
      expect(formatGrade(grade)).toBe("—");
    expect(formatGrade(88.25)).toBe("88.3");
  });

  it("03 strips a UTF-8 BOM before parsing CSV", () => {
    const csv = "\uFEFF" + exportCsv(createDemo().courses);
    expect(parseCsv(csv)).toHaveLength(6);
  });

  it("04 rejects whitespace-only CSV uploads", () => {
    expect(() => parseCsv("   \n   ")).toThrow(/empty/i);
  });

  it("05 rejects JSON backup arrays at the root", () => {
    expect(() => parseBackup("[1,2,3]")).toThrow(/object/i);
    expect(() => parseBackup("broken")).toThrow(/valid json/i);
  });

  it("06 trims workspace hash fragments before resolving views", () => {
    expect(workspaceViewFromHash("# whatif ")).toBe("whatif");
    expect(workspaceViewFromHash("  gpa")).toBe("gpa");
    expect(workspaceViewFromHash("# unknown-view ")).toBe("overview");
  });

  it("07 keeps invalid accent colors from throwing during contrast adjustment", () => {
    expect(readableAccent("#12", "light")).toBe("#12");
    expect(contrastRatio("#12", "#xy")).toBe(1);
    expect(contrastRatio("#000000", "#ffffff")).toBe(21);
  });

  it("08 ignores history snapshots with unparsable timestamps", () => {
    const snapshots = [
      {
        at: "bad",
        semester: "fall",
        grades: { c: 70 },
        assignments: { c: { a: { name: "Work", status: "graded", percent: 70 } } },
      },
      {
        at: "2026-02-01",
        semester: "fall",
        grades: { c: 80 },
        assignments: { c: { a: { name: "Work", status: "graded", percent: 80 } } },
      },
    ] as Parameters<typeof assignmentChanges>[0];
    expect(assignmentChanges(snapshots, [course])).toHaveLength(0);
  });

  it("09 skips bell blocks with malformed clock values", () => {
    const broken = {
      id: "x",
      title: "Study hall",
      courseId: "c",
      semester: "Fall 2026",
      day: 3,
      start: "bad",
      end: "09:20",
      room: "1",
    };
    expect(
      bellStatus([broken], "Fall 2026", new Date(2026, 9, 14, 9, 0, 0)),
    ).toBeNull();
  });

  it("10 fills missing category cells when exporting CSV rows", () => {
    const row = createDemo().courses[0];
    row.assignments[0].categoryId = "missing";
    const parsed = Papa.parse<Record<string, string>>(exportCsv([row]), {
      header: true,
    }).data[0];
    expect(parsed.category).toBe("");
    expect(parsed.weight).toBe("");
  });

  it("11 rejects malformed semester date strings in progress calculations", () => {
    expect(semesterProgress("2026/01/01", "2026-06-01")).toBe(0);
    expect(semesterProgress("2026-01-01", "2026-13-40")).toBe(0);
    expect(
      semesterProgress(
        "2026-01-01",
        "2026-06-01",
        new Date(2026, 2, 1, 12),
      ),
    ).toBeGreaterThan(0);
  });

  it("12 ignores nonfinite course averages in mean grade calculations", () => {
    const bad = {
      ...course,
      assignments: [{ ...work, earned: Infinity }],
    } as Course;
    expect(averageGrade([bad])).toBeNull();
    expect(averageGrade([course])).toBe(80);
  });

  it("13 returns null cumulative GPA when the blended result is nonfinite", () => {
    expect(
      cumulativeGpa([course], {
        ...defaultPolicy,
        priorCredits: Number.MAX_VALUE,
        priorGpa: Number.MAX_VALUE,
      }),
    ).toBeNull();
  });

  it("14 classifies connection refused as a network error without leaking details", () => {
    const error = connectionError(
      Object.assign(new Error("upstream secret"), { code: "ECONNREFUSED" }),
      "sign-in",
    );
    expect(error.code).toBe("NETWORK");
    expect(error.details?.stage).toBe("sign-in");
    expect(JSON.stringify(error)).not.toContain("secret");
  });

  it("15 reports impossible GPA targets when requirements exceed the ceiling", () => {
    const out = requiredFutureGpa(40, 10, 5, 4, 4);
    expect(out.possible).toBe(false);
    expect(out.value).toBeCloseTo(7.5, 5);
    const fine = requiredFutureGpa(40, 10, 3.2, 4, 4);
    expect(fine.possible).toBe(true);
    expect(fine.value).toBeCloseTo(1.2, 5);
  });
});