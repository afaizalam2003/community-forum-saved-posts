import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { saves, type Post } from "@/db/schema";
import type { HydratedPost } from "@/lib/types";

export type PostWithAuthor = Post & { author: { id: string; name: string } };

/**
 * Batched hasSaved/savesCount hydration (SPEC §6). For a page of N posts this
 * is exactly 2 queries — one GROUP BY for counts, one membership lookup for
 * the actor — plus the page query the caller already ran. Never N+1.
 * Shared by the feed and the saved list.
 */
export function hydratePosts(
  actorId: string,
  page: PostWithAuthor[],
): HydratedPost[] {
  if (page.length === 0) return [];
  const postIds = page.map((p) => p.id);

  // Query 1: active-save counts for the whole page.
  const countRows = db
    .select({ postId: saves.postId, savesCount: count() })
    .from(saves)
    .where(and(eq(saves.active, true), inArray(saves.postId, postIds)))
    .groupBy(saves.postId)
    .all();

  // Query 2: which of these the actor has actively saved.
  const savedRows = db
    .select({ postId: saves.postId })
    .from(saves)
    .where(
      and(
        eq(saves.active, true),
        eq(saves.userId, actorId),
        inArray(saves.postId, postIds),
      ),
    )
    .all();

  return mergeHydration(page, countRows, savedRows);
}

/** Pure in-memory merge, split out so it's trivially unit-testable. */
export function mergeHydration(
  page: PostWithAuthor[],
  countRows: { postId: string; savesCount: number }[],
  savedRows: { postId: string }[],
): HydratedPost[] {
  const countByPost = new Map(countRows.map((r) => [r.postId, r.savesCount]));
  const savedSet = new Set(savedRows.map((r) => r.postId));

  return page.map((post) => ({
    id: post.id,
    courseId: post.courseId,
    author: post.author,
    title: post.title,
    body: post.body,
    createdAt: post.createdAt,
    hasSaved: savedSet.has(post.id),
    savesCount: countByPost.get(post.id) ?? 0,
  }));
}
