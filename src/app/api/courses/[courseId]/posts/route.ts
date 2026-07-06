import { and, desc, eq, lt, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { posts, users } from "@/db/schema";
import { assertCanReadCourse, getActor, handle } from "@/lib/auth";
import { hydratePosts } from "@/lib/business/hydrate";
import { decodeCursor, encodeCursor, parsePageQuery } from "@/lib/pagination";
import type { FeedPage } from "@/lib/types";

const paramsSchema = z.object({ courseId: z.string().min(1) });

type Ctx = { params: Promise<{ courseId: string }> };

/** GET /api/courses/:courseId/posts — course feed, newest first (SPEC §6). */
export const GET = handle<Ctx>(async (req, ctx) => {
  const actor = getActor(req);
  const { courseId } = paramsSchema.parse(await ctx.params);
  assertCanReadCourse(actor, courseId);
  const { limit, cursor } = parsePageQuery(req);

  const cursorFilter = cursor
    ? (() => {
        const { sortValue, id } = decodeCursor(cursor);
        return or(
          lt(posts.createdAt, sortValue),
          and(eq(posts.createdAt, sortValue), lt(posts.id, id)),
        );
      })()
    : undefined;

  // Page query (1 of ≤3): posts + author in a single join, limit+1 to know
  // whether another page exists.
  const rows = db
    .select({
      id: posts.id,
      courseId: posts.courseId,
      authorId: posts.authorId,
      title: posts.title,
      body: posts.body,
      createdAt: posts.createdAt,
      author: { id: users.id, name: users.name },
    })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(and(eq(posts.courseId, courseId), cursorFilter))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(limit + 1)
    .all();

  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor =
    rows.length > limit && last ? encodeCursor(last.createdAt, last.id) : null;

  const body: FeedPage = {
    items: hydratePosts(actor.id, page),
    nextCursor,
  };
  return Response.json(body);
});
