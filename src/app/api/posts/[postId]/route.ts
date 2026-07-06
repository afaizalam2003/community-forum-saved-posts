import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { posts, saves } from "@/db/schema";
import {
  assertModerator,
  assertPostExists,
  getActor,
  handle,
} from "@/lib/auth";

const paramsSchema = z.object({ postId: z.string().min(1) });

type Ctx = { params: Promise<{ postId: string }> };

/**
 * DELETE /api/posts/:postId — moderator-only removal (SPEC §6). 403 for
 * students. Missing post is 404 for any role (bare-post-id ordering, §5).
 * Removes the post's saves first to satisfy the FK; this is the one hard
 * delete in the system — moderation removal, not user history.
 */
export const DELETE = handle<Ctx>(async (req, ctx) => {
  const { postId } = paramsSchema.parse(await ctx.params);
  const actor = getActor(req);
  assertPostExists(postId);
  assertModerator(actor);

  db.transaction((tx) => {
    tx.delete(saves).where(eq(saves.postId, postId)).run();
    tx.delete(posts).where(eq(posts.id, postId)).run();
  });

  return Response.json({ ok: true });
});
