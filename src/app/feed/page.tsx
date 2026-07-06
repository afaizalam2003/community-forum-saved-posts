"use client";

import { useState } from "react";
import { useFeed } from "@/hooks/use-feed";
import { useToggleSave } from "@/hooks/use-toggle-save";
import { ApiError } from "@/lib/api-client";
import { CourseSelect, demoCourses } from "@/components/course-select";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { PostCard } from "@/components/post-card";
import { useI18n } from "@/components/providers";
import { SkeletonList } from "@/components/skeleton-card";

export default function FeedPage() {
  const { t } = useI18n();
  const [courseId, setCourseId] = useState<string>(demoCourses[0].id);
  const feed = useFeed(courseId);
  const toggleSave = useToggleSave();

  const items = feed.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>{t("tabs.feed")}</h1>
          <span className="page-head__sub">{t("feed.subtitle")}</span>
        </div>
        <CourseSelect courseId={courseId} onChange={setCourseId} />
      </div>

      {feed.isPending && <SkeletonList />}

      {feed.isError &&
        (feed.error instanceof ApiError && feed.error.status === 403 ? (
          <EmptyState
            title={t("feed.forbidden.title")}
            body={t("feed.forbidden.body")}
          />
        ) : (
          <ErrorState
            title={t("error.title")}
            retryLabel={t("error.retry")}
            onRetry={() => void feed.refetch()}
          />
        ))}

      {feed.isSuccess && items.length === 0 && (
        <EmptyState
          title={t("feed.empty.title")}
          body={t("feed.empty.body")}
        />
      )}

      {feed.isSuccess && items.length > 0 && (
        <ul className="post-list">
          {items.map((post, index) => (
            <PostCard
              key={post.id}
              post={post}
              index={index}
              onToggleSave={() => toggleSave.mutate(post)}
            />
          ))}
        </ul>
      )}

      {feed.hasNextPage && (
        <button
          type="button"
          className="load-more"
          onClick={() => void feed.fetchNextPage()}
          disabled={feed.isFetchingNextPage}
        >
          {feed.isFetchingNextPage ? t("loading") : t("loadMore")}
        </button>
      )}
    </section>
  );
}
