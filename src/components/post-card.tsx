"use client";

import { formatSavesCount } from "@/lib/business/plural";
import { formatRelativeTime } from "@/lib/time";
import type { HydratedPost } from "@/lib/types";
import { useI18n } from "@/components/providers";
import { SaveRibbon } from "@/components/save-ribbon";

/**
 * Pure presentation: receives a fully-hydrated post and a toggle callback.
 * Styled as a library index card — mono catalog number, serif title, ruled
 * hairline, and a rubber stamp that fades in when saved (the stamp is always
 * rendered so toggling causes zero layout shift).
 */
export function PostCard({
  post,
  onToggleSave,
  index = 0,
}: {
  post: HydratedPost;
  onToggleSave: () => void;
  index?: number;
}) {
  const { locale, t } = useI18n();

  return (
    <li>
      <article
        className={`post-card card-enter${post.hasSaved ? " is-saved" : ""}`}
        style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      >
        <SaveRibbon
          saved={post.hasSaved}
          labelSave={t("ribbon.save")}
          labelSaved={t("ribbon.saved")}
          onToggle={onToggleSave}
        />
        <div className="post-card__cat">
          № {post.id} · {post.courseId}
        </div>
        <h2 className="post-card__title">{post.title}</h2>
        <p className="post-card__body">{post.body}</p>
        <footer className="post-card__meta">
          <span>{t("post.by", { name: post.author.name })}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={new Date(post.createdAt).toISOString()}>
            {formatRelativeTime(post.createdAt, locale)}
          </time>
          <span className="post-card__count">
            <span className="post-card__stamp" aria-hidden="true">
              {t("ribbon.saved")}
            </span>{" "}
            {formatSavesCount(post.savesCount, locale)}
          </span>
        </footer>
      </article>
    </li>
  );
}
