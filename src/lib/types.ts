/**
 * Shared API wire types. Kept dependency-free so both the server (hydration,
 * routes) and the client (api-client, hooks, components) can import them
 * without dragging DB code into the browser bundle.
 */

export type Role = "student" | "moderator";

export type HydratedPost = {
  id: string;
  courseId: string;
  author: { id: string; name: string };
  title: string;
  body: string;
  createdAt: number;
  /** For the CURRENT actor. */
  hasSaved: boolean;
  /** Active saves only. */
  savesCount: number;
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
};

export type FeedPage = Page<HydratedPost>;
