import { z } from "zod";

/**
 * Cursor pagination (SPEC §6): default limit 20, max 50. A cursor is
 * "<sortValue>:<rowId>" — the (created_at, id) / (updated_at, id) pair of the
 * last item — which keeps "newest first" stable while rows are inserted,
 * unlike OFFSET. ":" is safe as a separator because ids never contain it.
 */
export const pageQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z
    .string()
    .regex(/^\d+:.+$/, "Malformed cursor")
    .optional(),
});

export type PageQuery = z.infer<typeof pageQuerySchema>;

export function parsePageQuery(req: Request): PageQuery {
  const url = new URL(req.url);
  return pageQuerySchema.parse({
    limit: url.searchParams.get("limit") ?? undefined,
    cursor: url.searchParams.get("cursor") ?? undefined,
  });
}

export function encodeCursor(sortValue: number, id: string): string {
  return `${sortValue}:${id}`;
}

export function decodeCursor(cursor: string): { sortValue: number; id: string } {
  const sep = cursor.indexOf(":");
  return {
    sortValue: Number(cursor.slice(0, sep)),
    id: cursor.slice(sep + 1),
  };
}
