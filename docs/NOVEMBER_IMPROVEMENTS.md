# Grade summaries

`gradeDistribution(courses, policy)` counts current letter grades and separately reports unknown grades. It does not count ungraded courses as failing and does not fabricate historical performance. Inputs are not mutated; this is a library API addition.

`requiredFutureGpa(priorCredits, priorGpa, futureCredits, targetGpa, maxGpa)` solves a hypothetical credit-weighted cumulative target. It returns an unrounded required future GPA, zero when no additional quality points are required, or null above the configured ceiling. This is planning arithmetic, not a prediction of future grades.
