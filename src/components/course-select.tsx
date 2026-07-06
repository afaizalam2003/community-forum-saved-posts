"use client";

import { useI18n } from "@/components/providers";

/** The two seeded courses; a courses endpoint is out of scope (SPEC §0). */
export const demoCourses = [
  { id: "c_ts", name: "Intro to TypeScript" },
  { id: "c_db", name: "Databases 101" },
] as const;

export function CourseSelect({
  courseId,
  onChange,
}: {
  courseId: string;
  onChange: (courseId: string) => void;
}) {
  const { t } = useI18n();

  return (
    <label className="control control--page">
      {t("feed.courseLabel")}
      <select value={courseId} onChange={(e) => onChange(e.target.value)}>
        {demoCourses.map((course) => (
          <option key={course.id} value={course.id}>
            {course.name}
          </option>
        ))}
      </select>
    </label>
  );
}
