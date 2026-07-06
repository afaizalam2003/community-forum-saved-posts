import { beforeAll, describe, expect, it } from "vitest";
import { sqlite } from "@/db/client";
import { runMigrations } from "@/db/migrate";
import { runSeed } from "@/db/seed";
import { GET as getFeed } from "@/app/api/courses/[courseId]/posts/route";
import { DELETE as removePost } from "@/app/api/posts/[postId]/route";
import {
  DELETE as unsavePost,
  POST as savePost,
} from "@/app/api/posts/[postId]/save/route";
import { GET as getSaved } from "@/app/api/saved/route";
import type { FeedPage, HydratedPost } from "@/lib/types";

// Route handlers are called directly as functions against an in-memory
// SQLite (DATABASE_PATH=:memory: via vitest.config.ts), migrated + seeded
// fresh for this file. The dev DB is never touched.

beforeAll(() => {
  runMigrations();
  runSeed();
});

function req(path: string, userId?: string, method = "GET"): Request {
  const headers = new Headers();
  if (userId) headers.set("x-user-id", userId);
  return new Request(`http://test.local${path}`, { method, headers });
}

const params = <T extends Record<string, string>>(p: T) => ({
  params: Promise.resolve(p),
});

const feed = (courseId: string, userId?: string) =>
  getFeed(req(`/api/courses/${courseId}/posts`, userId), params({ courseId }));

const save = (postId: string, userId?: string) =>
  savePost(req(`/api/posts/${postId}/save`, userId, "POST"), params({ postId }));

const unsave = (postId: string, userId?: string) =>
  unsavePost(
    req(`/api/posts/${postId}/save`, userId, "DELETE"),
    params({ postId }),
  );

const saveRowCount = (userId: string, postId: string): number => {
  const row = sqlite
    .prepare(
      "SELECT COUNT(*) AS n FROM saves WHERE user_id = ? AND post_id = ?",
    )
    .get(userId, postId) as { n: number };
  return row.n;
};

describe("authz boundaries", () => {
  it("401 when x-user-id is missing", async () => {
    expect((await feed("c_ts", undefined)).status).toBe(401);
    expect((await save("p_001", undefined)).status).toBe(401);
    expect(
      (await getSaved(req("/api/saved"), { params: Promise.resolve({}) }))
        .status,
    ).toBe(401);
  });

  it("401 when x-user-id names an unknown user", async () => {
    expect((await feed("c_ts", "u_ghost")).status).toBe(401);
  });

  it("403 when student u_bea reads c_db (not enrolled)", async () => {
    expect((await feed("c_db", "u_bea")).status).toBe(403);
  });

  it("403 before 404 on course routes: unknown course is 403 for a non-enrolled student", async () => {
    expect((await feed("c_nope", "u_bea")).status).toBe(403);
  });

  it("404 for a moderator on an unknown course", async () => {
    expect((await feed("c_nope", "u_mod")).status).toBe(404);
  });

  it("moderator reads any course without enrollment", async () => {
    expect((await feed("c_db", "u_mod")).status).toBe(200);
  });

  it("404 when saving a post that doesn't exist", async () => {
    expect((await save("p_999", "u_ali")).status).toBe(404);
  });

  it("403 when a student saves a post in a course they're not enrolled in", async () => {
    // p_006 is in c_db; u_bea is enrolled in c_ts only.
    expect((await save("p_006", "u_bea")).status).toBe(403);
  });

  it("the saved list is me-scoped: nobody sees u_ali's saves", async () => {
    // u_cy has no saves at all → empty list, not u_ali's.
    const cyRes = await getSaved(req("/api/saved", "u_cy"), {
      params: Promise.resolve({}),
    });
    expect(cyRes.status).toBe(200);
    expect(((await cyRes.json()) as FeedPage).items).toEqual([]);

    // u_bea has exactly one own save (s_3 on p_002) → only that one.
    const beaRes = await getSaved(req("/api/saved", "u_bea"), {
      params: Promise.resolve({}),
    });
    const beaBody = (await beaRes.json()) as FeedPage;
    expect(beaBody.items.map((p) => p.id)).toEqual(["p_002"]);
  });

  it("403 when a student calls the moderator remove endpoint", async () => {
    expect(
      (
        await removePost(
          req("/api/posts/p_004", "u_ali", "DELETE"),
          params({ postId: "p_004" }),
        )
      ).status,
    ).toBe(403);
  });
});

describe("save happy path — idempotency, soft delete, reactivation", () => {
  const post = "p_001"; // no seed saves touch p_001
  const user = "u_ali";

  it("save → hasSaved true, count 1", async () => {
    const res = await save(post, user);
    expect(res.status).toBe(200);
    const body = (await res.json()) as HydratedPost;
    expect(body.hasSaved).toBe(true);
    expect(body.savesCount).toBe(1);
  });

  it("second save → 200, still count 1, no duplicate row", async () => {
    const res = await save(post, user);
    expect(res.status).toBe(200);
    const body = (await res.json()) as HydratedPost;
    expect(body.savesCount).toBe(1);
    expect(saveRowCount(user, post)).toBe(1);
  });

  it("un-save → hasSaved false, count 0, row kept (soft delete)", async () => {
    const res = await unsave(post, user);
    expect(res.status).toBe(200);
    const body = (await res.json()) as HydratedPost;
    expect(body.hasSaved).toBe(false);
    expect(body.savesCount).toBe(0);
    expect(saveRowCount(user, post)).toBe(1);
  });

  it("un-saving again → 200 no-op", async () => {
    const res = await unsave(post, user);
    expect(res.status).toBe(200);
    expect(((await res.json()) as HydratedPost).hasSaved).toBe(false);
  });

  it("re-save reactivates the SAME row — count on saves stays 1", async () => {
    const res = await save(post, user);
    expect(res.status).toBe(200);
    const body = (await res.json()) as HydratedPost;
    expect(body.hasSaved).toBe(true);
    expect(body.savesCount).toBe(1);
    expect(saveRowCount(user, post)).toBe(1);
  });

  it("feed reflects the save and stays newest-first", async () => {
    const res = await feed("c_ts", user);
    const body = (await res.json()) as FeedPage;
    const item = body.items.find((p) => p.id === post);
    expect(item?.hasSaved).toBe(true);
    const times = body.items.map((p) => p.createdAt);
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("saved list is most-recently-saved first and active-only", async () => {
    const res = await getSaved(req("/api/saved", user), {
      params: Promise.resolve({}),
    });
    const body = (await res.json()) as FeedPage;
    const ids = body.items.map((p) => p.id);
    // p_001 was re-saved just now → first; seed save p_002 follows;
    // p_007 (seed-inactive) must not appear.
    expect(ids[0]).toBe(post);
    expect(ids).toContain("p_002");
    expect(ids).not.toContain("p_007");
    expect(body.items.every((p) => p.hasSaved)).toBe(true);
  });
});
