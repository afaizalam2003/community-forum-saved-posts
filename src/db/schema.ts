import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role", { enum: ["student", "moderator"] }).notNull(),
});

export const courses = sqliteTable("courses", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
});

export const enrollments = sqliteTable(
  "enrollments",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
  },
  (t) => [uniqueIndex("enrollments_user_course_unique").on(t.userId, t.courseId)],
);

export const posts = sqliteTable(
  "posts",
  {
    id: text("id").primaryKey(),
    courseId: text("course_id")
      .notNull()
      .references(() => courses.id),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    title: text("title").notNull(),
    body: text("body").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("posts_course_created_idx").on(t.courseId, t.createdAt)],
);

export const saves = sqliteTable(
  "saves",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    // Soft delete: un-saving flips this to false, the row is never removed.
    active: integer("active", { mode: "boolean" }).notNull(),
    // First-ever save time, preserved across un-save/re-save cycles.
    createdAt: integer("created_at").notNull(),
    // Bumped on every transition; drives "most-recently-saved first".
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    uniqueIndex("saves_user_post_unique").on(t.userId, t.postId),
    index("saves_user_active_idx").on(t.userId, t.active, t.updatedAt),
    index("saves_post_active_idx").on(t.postId, t.active),
  ],
);

export type User = typeof users.$inferSelect;
export type Course = typeof courses.$inferSelect;
export type Enrollment = typeof enrollments.$inferSelect;
export type Post = typeof posts.$inferSelect;
export type Save = typeof saves.$inferSelect;
export type Role = User["role"];
