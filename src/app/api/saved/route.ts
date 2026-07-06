import { and, desc, eq, lt, or } from "drizzle-orm";
import { db } from "@/db/client";
import { posts, saves, users } from "@/db/schema";
import { getActor, handle } from "@/lib/auth";
import { hydratePosts } from "@/lib/business/hydrate";
import { decodeCursor, encodeCursor, parsePageQuery } from "@/lib/pagination";
import type { FeedPage } from "@/lib/types";

/**
 * GET /api/saved — the CURRENT actor's saved list, most-recently-saved first
 * (saves.updated_at DESC). Implicitly "me": there is no userId parameter, so
 * reading another user's list is structurally impossible (SPEC §6).
 */
export const GET = handle(async (req) => {
  const actor = getActor(req);
  const { limit, cursor } = parsePageQuery(req);

  const cursorFilter = cursor
    ? (() => {
        const { sortValue, id } = decodeCursor(cursor);
        return or(
          lt(saves.updatedAt, sortValue),
          and(eq(saves.updatedAt, sortValue), lt(saves.id, id)),
        );
      })()
    : undefined;

  const rows = db
    .select({
      id: posts.id,
      courseId: posts.courseId,
      authorId: posts.authorId,
      title: posts.title,
      body: posts.body,
      createdAt: posts.createdAt,
      author: { id: users.id, name: users.name },
      saveUpdatedAt: saves.updatedAt,
      saveId: saves.id,
    })
    .from(saves)
    .innerJoin(posts, eq(saves.postId, posts.id))
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(
      and(eq(saves.userId, actor.id), eq(saves.active, true), cursorFilter),
    )
    .orderBy(desc(saves.updatedAt), desc(saves.id))
    .limit(limit + 1)
    .all();

  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const nextCursor =
    rows.length > limit && last
      ? encodeCursor(last.saveUpdatedAt, last.saveId)
      : null;

  const body: FeedPage = {
    items: hydratePosts(actor.id, page),
    nextCursor,
  };
  return Response.json(body);
});
