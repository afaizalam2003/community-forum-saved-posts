"use client";

import { useSaved } from "@/hooks/use-saved";
import { useToggleSave } from "@/hooks/use-toggle-save";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { PostCard } from "@/components/post-card";
import { useI18n } from "@/components/providers";
import { SkeletonList } from "@/components/skeleton-card";

export default function SavedPage() {
  const { t } = useI18n();
  const saved = useSaved();
  const toggleSave = useToggleSave();

  const items = saved.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>{t("tabs.saved")}</h1>
          <span className="page-head__sub">{t("saved.subtitle")}</span>
        </div>
      </div>

      {saved.isPending && <SkeletonList />}

      {saved.isError && (
        <ErrorState
          title={t("error.title")}
          retryLabel={t("error.retry")}
          onRetry={() => void saved.refetch()}
        />
      )}

      {saved.isSuccess && items.length === 0 && (
        <EmptyState
          title={t("saved.empty.title")}
          body={t("saved.empty.body")}
          ctaLabel={t("saved.empty.cta")}
          ctaHref="/feed"
        />
      )}

      {saved.isSuccess && items.length > 0 && (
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

      {saved.hasNextPage && (
        <button
          type="button"
          className="load-more"
          onClick={() => void saved.fetchNextPage()}
          disabled={saved.isFetchingNextPage}
        >
          {saved.isFetchingNextPage ? t("loading") : t("loadMore")}
        </button>
      )}
    </section>
  );
}
