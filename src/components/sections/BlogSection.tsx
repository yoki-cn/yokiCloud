import { sitePath } from "../../utils/sitePath";
import { ArrowRight, BookOpen } from "lucide-react";

import type { Post } from "../../data/blog";
import { ExtRouteTag, Panel, Pill, SectionTitle, SystemState } from "../ui";

export type BlogSectionProps = {
  isLight: boolean;
  filteredPosts: Post[];
  blogTagOptions: string[];
  activeTag: string;
  setActiveTag: (tag: string) => void;
  years: string[];
  activeYear: string;
  setActiveYear: (year: string) => void;
  logUrl: string;
};

export default function BlogSection({
  isLight,
  filteredPosts,
  logUrl,
}: BlogSectionProps) {
  return (
    <section id="blog" className="py-10 md:py-14">
      <div className="flex flex-col gap-6">
        <SectionTitle
          isLight={isLight}
          kicker="SECONDARY LOG / 次要记录"
          title="记录节点"
          right={<ExtRouteTag href={logUrl} code="EXT-02" label="OPEN LOG" />}
          desc="近期文章与工程笔记。"
        />

        <Panel label="LOG INDEX / 文章索引" sublabel="READ ARTICLE" icon={BookOpen} right={<Pill>{filteredPosts.length} ITEMS</Pill>}>
          {filteredPosts.length ? (
            <div className="divide-y divide-[var(--yc-line)]">
              {filteredPosts.map((post) => (
                <a
                  key={post.id}
                  href={sitePath(post.link)}
                  aria-label={`阅读 ${post.title}`}
                  className="group grid gap-3 px-1 py-4 text-inherit no-underline transition hover:bg-[var(--yc-surface-inner)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--yc-focus)] md:grid-cols-[120px_1fr_auto]"
                >
                  <div className="yc-hud-text text-[10px] text-[var(--yc-dim)]">
                    <div>{post.date}</div>
                    <div className="mt-1">{post.id.toUpperCase()}</div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill tint="accent">{post.tag}</Pill>
                      <span className="yc-hud-text text-[9px] text-[var(--yc-dim)]">ARTICLE NODE</span>
                    </div>
                    <div className="heading-main mt-2 text-[15px] font-semibold tracking-wide text-[var(--yc-text)]">
                      {post.title}
                    </div>
                    <p className="text-muted-block mt-1 text-[11px] leading-relaxed text-[var(--yc-muted)]">
                      {post.summary}
                    </p>
                  </div>

                  <div className="yc-hud-text flex items-center gap-1.5 text-[9px] text-[var(--yc-dim)] group-hover:text-[var(--yc-text)] md:justify-end">
                    READ
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <SystemState
              title="没有匹配的记录节点"
              desc="当前标签或年份过滤器没有结果。切回 ALL 可查看完整记录。"
            />
          )}
        </Panel>
      </div>
    </section>
  );
}
