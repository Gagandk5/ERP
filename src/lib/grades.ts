export type LetterGrade = "A+" | "A" | "B+" | "B" | "C" | "D" | "F" | "—";

export interface ExamMarkComparable {
  marks_obtained: number | null;
  is_absent: boolean;
}

export interface ExamSummaryResult {
  subjectsGraded: number;
  totalObtained: number;
  totalMax: number;
  overallPercentage: number;
  letterGrade: LetterGrade;
  passed: boolean | null;
}

export function isSubjectMarkPassing(
  entry: ExamMarkComparable,
  passingMarks: number
): boolean {
  if (entry.is_absent || entry.marks_obtained === null) {
    return false;
  }
  return Number(entry.marks_obtained) >= Number(passingMarks);
}

export function computeExamResultSummary(
  entries: ExamMarkComparable[],
  maxMarks: number,
  passingMarks: number
): ExamSummaryResult {
  if (entries.length === 0) {
    return {
      subjectsGraded: 0,
      totalObtained: 0,
      totalMax: 0,
      overallPercentage: 0,
      letterGrade: "—",
      passed: null,
    };
  }

  let totalObtained = 0;
  let anySubjectFailed = false;

  for (const entry of entries) {
    if (entry.is_absent || entry.marks_obtained === null) {
      anySubjectFailed = true;
    } else {
      const obtained = Number(entry.marks_obtained);
      totalObtained += obtained;
      if (obtained < Number(passingMarks)) {
        anySubjectFailed = true;
      }
    }
  }

  const totalMax = entries.length * Number(maxMarks);
  const overallPercentage =
    totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;
  const passingPercentage =
    Number(maxMarks) > 0 ? (Number(passingMarks) / Number(maxMarks)) * 100 : 0;

  let letterGrade: LetterGrade;
  if (anySubjectFailed) {
    letterGrade = "F";
  } else if (overallPercentage >= 90) {
    letterGrade = "A+";
  } else if (overallPercentage >= 80) {
    letterGrade = "A";
  } else if (overallPercentage >= 70) {
    letterGrade = "B+";
  } else if (overallPercentage >= 60) {
    letterGrade = "B";
  } else if (overallPercentage >= 50) {
    letterGrade = "C";
  } else if (overallPercentage >= passingPercentage) {
    letterGrade = "D";
  } else {
    letterGrade = "F";
  }

  return {
    subjectsGraded: entries.length,
    totalObtained: Math.round(totalObtained * 100) / 100,
    totalMax: Math.round(totalMax * 100) / 100,
    overallPercentage,
    letterGrade,
    passed: !anySubjectFailed,
  };
}
