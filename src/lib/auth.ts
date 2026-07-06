import { and, eq } from "drizzle-orm";
import { ZodError } from "zod";
import { db } from "@/db/client";
import { courses, enrollments, posts, users, type Post } from "@/db/schema";
import type { Role } from "@/lib/types";

/**
 * All authorization lives here (SPEC §5): small throwing guards used by every
 * route handler, plus one error→HTTP mapping in handle(). Identity is stubbed
 * (x-user-id / x-user-role headers) but ENFORCED for real.
 *
 * 404-vs-403 ordering decision (state it once, apply it everywhere):
 * - Course-scoped routes check enrollment BEFORE course existence, so a
 *   student never learns whether a course they can't read exists.
 * - Bare post-id routes return 404 for a missing post regardless of role
 *   (the id space is opaque; a 404 leaks nothing useful), then 403 if the
 *   post exists but the student isn't enrolled in its course.
 */

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = "Unauthorized") {
    super(401, message);
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = "Forbidden") {
    super(403, message);
  }
}

export class NotFoundError extends HttpError {
  constructor(message = "Not found") {
    super(404, message);
  }
}

export type Actor = {
  id: string;
  name: string;
  role: Role;
};

/** 401 if the x-user-id header is missing or names an unknown user. */
export function getActor(req: Request): Actor {
  const userId = req.headers.get("x-user-id");
  if (!userId) throw new UnauthorizedError("Missing x-user-id header");

  const user = db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) throw new UnauthorizedError(`Unknown user: ${userId}`);

  // x-user-role is optional; the users table is the source of truth when the
  // header is absent or garbage (SPEC §5).
  const headerRole = req.headers.get("x-user-role");
  const role: Role =
    headerRole === "student" || headerRole === "moderator"
      ? headerRole
      : user.role;

  return { id: user.id, name: user.name, role };
}

function isEnrolled(userId: string, courseId: string): boolean {
  const row = db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(
      and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)),
    )
    .get();
  return row !== undefined;
}

/**
 * Course-scoped read: enrollment (403) is checked before existence (404) so a
 * non-enrolled student can't probe which course ids exist. Moderators skip
 * enrollment entirely and get a plain 404 for a missing course.
 */
export function assertCanReadCourse(actor: Actor, courseId: string): void {
  if (actor.role === "student" && !isEnrolled(actor.id, courseId)) {
    throw new ForbiddenError(`Not enrolled in course: ${courseId}`);
  }
  const course = db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.id, courseId))
    .get();
  if (!course) throw new NotFoundError(`Course not found: ${courseId}`);
}

/** 404 if the post id doesn't exist — for bare post-id routes, any role. */
export function assertPostExists(postId: string): Post {
  const post = db.select().from(posts).where(eq(posts.id, postId)).get();
  if (!post) throw new NotFoundError(`Post not found: ${postId}`);
  return post;
}

/** 403 if a student isn't enrolled in the post's course; moderators pass. */
export function assertCanReadPost(actor: Actor, post: Post): void {
  if (actor.role === "student" && !isEnrolled(actor.id, post.courseId)) {
    throw new ForbiddenError("Not enrolled in this post's course");
  }
}

/** 403 unless the actor is a moderator. */
export function assertModerator(actor: Actor): void {
  if (actor.role !== "moderator") {
    throw new ForbiddenError("Moderator role required");
  }
}

type Handler<Ctx> = (req: Request, ctx: Ctx) => Promise<Response> | Response;

/**
 * Centralized error→HTTP mapping: guards throw typed errors, this wrapper
 * turns them into responses. No per-route try/catch (SPEC §5).
 */
export function handle<Ctx>(fn: Handler<Ctx>): Handler<Ctx> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (error) {
      if (error instanceof HttpError) {
        return Response.json({ error: error.message }, { status: error.status });
      }
      if (error instanceof ZodError) {
        return Response.json(
          { error: "Invalid request", issues: error.issues },
          { status: 400 },
        );
      }
      console.error(error);
      return Response.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}
