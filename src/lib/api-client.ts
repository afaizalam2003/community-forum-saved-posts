import type { FeedPage, HydratedPost, Role } from "./types";

/**
 * Thin typed fetch wrapper (SPEC §7). Injects the stubbed identity headers
 * from the current acting user, throws a typed ApiError on non-2xx, returns
 * parsed typed data. The UI never calls fetch directly.
 */

export type ActingUser = { id: string; name: string; role: Role };

/** The seeded users, mirrored for the acting-as switcher (login is stubbed). */
export const demoUsers: readonly ActingUser[] = [
  { id: "u_ali", name: "Ali", role: "student" },
  { id: "u_bea", name: "Bea", role: "student" },
  { id: "u_cy", name: "Cy", role: "student" },
  { id: "u_mod", name: "Mona", role: "moderator" },
];

export const defaultUser: ActingUser = {
  id: "u_ali",
  name: "Ali",
  role: "student",
};

let actingUser: ActingUser = defaultUser;

export function setActingUser(user: ActingUser): void {
  actingUser = user;
}

export function getActingUser(): ActingUser {
  return actingUser;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "x-user-id": actingUser.id,
      "x-user-role": actingUser.role,
      ...init?.headers,
    },
  });
  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // non-JSON error body; keep the generic message
    }
    throw new ApiError(res.status, message);
  }
  return (await res.json()) as T;
}

const withCursor = (path: string, cursor?: string) =>
  cursor ? `${path}?cursor=${encodeURIComponent(cursor)}` : path;

export const api = {
  feed: (courseId: string, cursor?: string) =>
    request<FeedPage>(withCursor(`/api/courses/${courseId}/posts`, cursor)),
  saved: (cursor?: string) => request<FeedPage>(withCursor("/api/saved", cursor)),
  save: (postId: string) =>
    request<HydratedPost>(`/api/posts/${postId}/save`, { method: "POST" }),
  unsave: (postId: string) =>
    request<HydratedPost>(`/api/posts/${postId}/save`, { method: "DELETE" }),
  removePost: (postId: string) =>
    request<{ ok: boolean }>(`/api/posts/${postId}`, { method: "DELETE" }),
};
