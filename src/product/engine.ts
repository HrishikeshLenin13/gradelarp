import { CourseSchema, type Course, type GpaPolicy } from "../lib/model";
import { categoryBreakdown, courseGrade, gpa } from "../lib/calculations";
import type { Scenario, Schedule, TranscriptRecord } from "./model";
export function courseFingerprint(course: Course) {
  return JSON.stringify([course.mode, course.categories, course.assignments]);
}
/** Immutable simulation. Stale/deleted references fail visibly instead of silently changing math. */
export function applyScenario(
  course: Course,
  scenario: Pick<Scenario, "courseId" | "changes" | "additions">,
): Course {
  if (scenario.courseId !== course.id)
    throw new Error("This scenario belongs to another course.");
  const changesById = new Map(
    scenario.changes.map((change) => [change.assignmentId, change]),
  );
  if (changesById.size !== scenario.changes.length)
    throw new Error("Duplicate assignment changes.");
  const assignmentIds = new Set(
    course.assignments.map((assignment) => assignment.id),
  );
  for (const change of scenario.changes)
    if (!assignmentIds.has(change.assignmentId))
      throw new Error(
        "An assignment in this scenario was deleted. Reset or rebuild the scenario.",
      );
  return CourseSchema.parse({
    ...course,
    assignments: [
      ...course.assignments.map((a) => {
        const c = changesById.get(a.id);
        return c ? { ...a, earned: c.earned, status: c.status } : a;
      }),
      ...scenario.additions,
    ],
  });
}
export function calculationExplanation(course: Course) {
  const rows = categoryBreakdown(course);
  const activeWeight = rows
    .filter((x) => x.grade !== null && x.weight > 0)
    .reduce((n, x) => n + x.weight, 0);
  return {
    mode: course.mode,
    grade: courseGrade(course),
    activeWeight,
    rows: rows.map((r) => ({
      ...r,
      effectiveWeight:
        course.mode === "weighted" && r.grade !== null && activeWeight
          ? (r.weight / activeWeight) * 100
          : 0,
    })),
  };
}
export function requiredFutureGpa(
  qualityPoints: number,
  credits: number,
  target: number,
  futureCredits: number,
  maximum: number,
) {
  if (
    ![qualityPoints, credits, target, futureCredits, maximum].every(
      Number.isFinite,
    ) ||
    qualityPoints < 0 ||
    credits < 0 ||
    target < 0 ||
    futureCredits <= 0 ||
    maximum < 0
  )
    throw new Error("Enter valid credits and GPA values.");
  const raw =
    (target * (credits + futureCredits) - qualityPoints) / futureCredits;
  return {
    value: Math.max(0, Number.isFinite(raw) ? raw : 0),
    possible: Number.isFinite(raw) && raw <= maximum + 1e-10,
    alreadySecured: Number.isFinite(raw) && raw <= 0,
  };
}
export function maximumPoints(policy: GpaPolicy, level: Course["level"]) {
  const thresholds = [...policy.scale].sort((a, b) => b.min - a.min);
  const candidates = [
    0,
    100,
    policy.bonusMinimum,
    ...policy.scale.map((s) => s.min),
  ];
  return Math.max(
    ...candidates.map((grade) => {
      const points = thresholds.find((s) => grade >= s.min)?.points ?? 0;
      return (
        points +
        (grade >= policy.bonusMinimum
          ? level === "AP"
            ? policy.apBonus
            : level === "Honors"
              ? policy.honorsBonus
              : 0
          : 0)
      );
    }),
  );
}
export function transcriptCourses(records: TranscriptRecord[]): Course[] {
  return records.map((r) => ({
    id: `record-${r.id}`,
    name: r.course,
    teacher: "",
    level: r.level,
    semester: r.semester,
    credits: r.credits,
    mode: "points",
    target: 90,
    color: "#93536f",
    categories: [{ id: "final", name: "Final grade", weight: 100 }],
    assignments: [
      {
        id: r.id,
        name: "Entered final grade",
        categoryId: "final",
        earned: r.grade,
        possible: 100,
        status: "graded",
        due: "2000-01-01",
      },
    ],
  }));
}
export function cumulativeTotals(
  courses: Course[],
  policy: GpaPolicy,
  records: TranscriptRecord[] = [],
) {
  const actual = gpa([...courses, ...transcriptCourses(records)], policy);
  const credits = (actual?.credits ?? 0) + policy.priorCredits;
  const qualityPoints =
    (actual?.qualityPoints ?? 0) + policy.priorCredits * policy.priorGpa;
  return {
    credits,
    qualityPoints,
    value: credits ? qualityPoints / credits : null,
  };
}
export function bellStatus(
  schedules: Schedule[],
  semester: string,
  now = new Date(),
) {
  const today = schedules
    .filter((s) => s.day === now.getDay() && s.semester === semester)
    .sort((a, b) => a.start.localeCompare(b.start));
  const minute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const minutes = (s: string) => {
    if (!/^\d{2}:\d{2}$/.test(s)) return Number.NaN;
    return Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  };
  const current = today.find((s) => {
    const start = minutes(s.start);
    const end = minutes(s.end);
  return (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start &&
      start <= minute &&
      end > minute
    );
  });
  const next = today.find((s) => {
    const start = minutes(s.start);
    return Number.isFinite(start) && start > minute;
  });
  return current
    ? {
        kind: "current" as const,
        block: current,
        seconds: Math.ceil((minutes(current.end) - minute) * 60),
      }
    : next
      ? {
          kind: "next" as const,
          block: next,
          seconds: Math.ceil((minutes(next.start) - minute) * 60),
        }
      : null;
}
