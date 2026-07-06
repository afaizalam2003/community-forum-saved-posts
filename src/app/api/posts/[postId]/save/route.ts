import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { saves, users, type Post } from "@/db/schema";
import {
  assertCanReadPost,
  assertPostExists,
  getActor,
  handle,
  type Actor,
} from "@/lib/auth";
import { hydratePosts } from "@/lib/business/hydrate";
import { planSave, planUnsave } from "@/lib/business/saves";
import type { HydratedPost } from "@/lib/types";

const paramsSchema = z.object({ postId: z.string().min(1) });

type Ctx = { params: Promise<{ postId: string }> };

function authorize(req: Request, postId: string): { actor: Actor; post: Post } {
  const actor = getActor(req);
  const post = assertPostExists(postId); // 404 before 403 for bare post ids
  assertCanReadPost(actor, post);
  return { actor, post };
}

function existingSave(actorId: string, postId: string) {
  return (
    db
      .select({ active: saves.active })
      .from(saves)
      .where(and(eq(saves.userId, actorId), eq(saves.postId, postId)))
      .get() ?? null
  );
}

function hydratedPost(actor: Actor, post: Post): HydratedPost {
  const author = db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(eq(users.id, post.authorId))
    .get() ?? { id: post.authorId, name: post.authorId };
  const hydrated = hydratePosts(actor.id, [{ ...post, author }])[0];
  if (!hydrated) throw new Error("unreachable: hydrating one post yields one");
  return hydrated;
}

/**
 * POST /api/posts/:postId/save — idempotent save (SPEC §6). The pure planner
 * decides the intent; the write itself is a single upsert so a concurrent
 * double-save races into ON CONFLICT(user_id, post_id) DO UPDATE instead of
 * a duplicate row. Saving twice → 200, count unchanged.
 */
export const POST = handle<Ctx>(async (req, ctx) => {
  const { postId } = paramsSchema.parse(await ctx.params);
  const { actor, post } = authorize(req, postId);

  const intent = planSave(existingSave(actor.id, postId));
  if (intent.kind !== "noop") {
    const now = Date.now();
    db.insert(saves)
      .values({
        id: `s_${randomUUID()}`,
        userId: actor.id,
        postId,
        active: true,
        createdAt: now, // first-ever save time; preserved on reactivate below
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [saves.userId, saves.postId],
        set: { active: true, updatedAt: now },
      })
      .run();
  }

  return Response.json(hydratedPost(actor, post));
});

/**
 * DELETE /api/posts/:postId/save — idempotent un-save, soft delete (SPEC §6).
 * Flips active to false; never deletes the row. Un-saving something not
 * saved → 200 no-op.
 */
export const DELETE = handle<Ctx>(async (req, ctx) => {
  const { postId } = paramsSchema.parse(await ctx.params);
  const { actor, post } = authorize(req, postId);

  const intent = planUnsave(existingSave(actor.id, postId));
  if (intent.kind === "deactivate") {
    db.update(saves)
      .set({ active: false, updatedAt: Date.now() })
      .where(and(eq(saves.userId, actor.id), eq(saves.postId, postId)))
      .run();
  }

  return Response.json(hydratedPost(actor, post));
});
