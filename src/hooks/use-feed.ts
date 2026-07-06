"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { keys } from "@/lib/query-keys";

export function useFeed(courseId: string) {
  return useInfiniteQuery({
    queryKey: keys.feed(courseId),
    queryFn: ({ pageParam }) => api.feed(courseId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
