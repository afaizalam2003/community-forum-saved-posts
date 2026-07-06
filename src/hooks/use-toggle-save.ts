"use client";

import {
  useMutation,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { keys } from "@/lib/query-keys";
import type { FeedPage, HydratedPost } from "@/lib/types";

type PagedCache = InfiniteData<FeedPage> | undefined;

function flipInCache(
  data: PagedCache,
  postId: string,
  delta: 1 | -1,
): PagedCache {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.id === postId
          ? {
              ...item,
              hasSaved: delta === 1,
              savesCount: Math.max(0, item.savesCount + delta),
            }
          : item,
      ),
    })),
  };
}

/**
 * Optimistic save toggle (SPEC §7): flip hasSaved and nudge savesCount ±1 in
 * BOTH the feed and saved caches on mutate, roll back to the snapshot on
 * error, and invalidate both keys on settle so server truth wins (this is
 * what removes an un-saved card from the Saved view).
 */
export function useToggleSave() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (post: HydratedPost) =>
      post.hasSaved ? api.unsave(post.id) : api.save(post.id),

    onMutate: async (post) => {
      const feedKey = keys.feed(post.courseId);
      const savedKey = keys.saved();
      await Promise.all([
        queryClient.cancelQueries({ queryKey: feedKey }),
        queryClient.cancelQueries({ queryKey: savedKey }),
      ]);

      const prevFeed = queryClient.getQueryData<InfiniteData<FeedPage>>(feedKey);
      const prevSaved =
        queryClient.getQueryData<InfiniteData<FeedPage>>(savedKey);

      const delta = post.hasSaved ? (-1 as const) : (1 as const);
      queryClient.setQueryData<InfiniteData<FeedPage>>(feedKey, (data) =>
        flipInCache(data, post.id, delta),
      );
      queryClient.setQueryData<InfiniteData<FeedPage>>(savedKey, (data) =>
        flipInCache(data, post.id, delta),
      );

      return { prevFeed, prevSaved, feedKey, savedKey };
    },

    onError: (_error, _post, context) => {
      if (!context) return;
      queryClient.setQueryData(context.feedKey, context.prevFeed);
      queryClient.setQueryData(context.savedKey, context.prevSaved);
    },

    onSettled: (_data, _error, post) => {
      void queryClient.invalidateQueries({ queryKey: keys.feed(post.courseId) });
      void queryClient.invalidateQueries({ queryKey: keys.saved() });
    },
  });
}
