import Papa from "papaparse";
import { CourseSchema, StateSchema, type AppState, type Course } from "./model";
import { uid } from "./utils";
export const csvHeaders = [
  "course",
  "teacher",
  "level",
  "semester",
  "credits",
  "mode",
  "category",
  "weight",
  "assignment",
  "earned",
  "possible",
  "status",
  "due",
];
export function exportCsv(courses: Course[]) {
  return Papa.unparse(
    {
      fields: csvHeaders,
      data: courses.flatMap((course) => {
        const categories = new Map<string, Course["categories"][number]>();
        for (const category of course.categories) {
          if (!categories.has(category.id))
            categories.set(category.id, category);
        }
        return course.assignments.map((assignment) => {
          const category = categories.get(assignment.categoryId);
          return [
            course.name,
            course.teacher,
            course.level,
            course.semester,
            course.credits,
            course.mode,
            category?.name ?? "",
            category?.weight ?? "",
            assignment.name,
            assignment.earned ?? "",
            assignment.possible,
            assignment.status,
            assignment.due,
          ];
        });
      }),
    },
    { escapeFormulae: true },
  );
}
export function parseCsv(text: string): Course[] {
  const normalized = text.replace(/^\uFEFF/, "").trim();
  if (!normalized) throw new Error("CSV is empty.");
  const result = Papa.parse<Record<string, string>>(normalized, {
    header: true,
    skipEmptyLines: "greedy",
  });
  if (result.errors.length) throw new Error(`CSV: ${result.errors[0].message}`);
  const missing = csvHeaders.filter((h) => !result.meta.fields?.includes(h));
  if (missing.length) throw new Error(`Missing columns: ${missing.join(", ")}`);
  if (result.data.length > 10000)
    throw new Error("Import supports at most 10,000 rows.");
  const courses = new Map<
    string,
    {
      course: Course;
      categories: Map<string, Course["categories"][number]>;
    }
  >();
  result.data.forEach((r, i) => {
    const key = JSON.stringify([r.course, r.semester]);
    let entry = courses.get(key);
    if (!entry) {
      const course: Course = {
        id: uid(),
        name: r.course,
        teacher: r.teacher,
        level: r.level as Course["level"],
        semester: r.semester,
        credits: Number(r.credits),
        mode: r.mode as Course["mode"],
        target: 90,
        color: "#ada0ed",
        categories: [],
        assignments: [],
      };
      entry = { course, categories: new Map() };
      courses.set(key, entry);
    } else {
      const { course } = entry;
      if (
        course.teacher !== r.teacher ||
        course.level !== r.level ||
        course.credits !== Number(r.credits) ||
        course.mode !== r.mode
      ) {
        throw new Error(`Row ${i + 2}: inconsistent course metadata.`);
      }
    }
    const { course, categories } = entry;
    let cat = categories.get(r.category);
    if (!cat) {
      cat = { id: uid(), name: r.category, weight: Number(r.weight) };
      categories.set(r.category, cat);
      course.categories.push(cat);
    } else if (cat.weight !== Number(r.weight))
      throw new Error(`Row ${i + 2}: inconsistent category weight.`);
    course.assignments.push({
      id: uid(),
      name: r.assignment,
      categoryId: cat.id,
      earned: r.earned === "" ? null : Number(r.earned),
      possible: Number(r.possible),
      status: r.status as Course["assignments"][number]["status"],
      due: r.due,
    });
  });
  return Array.from(courses.values(), ({ course }) =>
    CourseSchema.parse(course),
  );
}
export function parseBackup(text: string): AppState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new SyntaxError("Backup is not valid JSON.");
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Backup must be a JSON object.");
  }
  return StateSchema.parse(parsed);
}
export function download(
  name: string,
  content: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
