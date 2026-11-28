import { ArrowRight, Shield } from "lucide-react";
import type { Project } from "../../data/projects";
import { sitePath } from "../../utils/sitePath";
import { ArchiveCard } from "./ArchiveCard";

export type ProjectCaseProps = { project: Project; onOpen?: () => void };

/** A real project dossier: each link remains an independent focus target. */
export function ProjectCase({ project, onOpen }: ProjectCaseProps) {
  return <ArchiveCard eyebrow={`FILE / ${project.year}`} title={project.title} desc={project.tagline} icon={Shield}
    signal="success" chips={project.stack.slice(0, 3).map((label) => ({ label }))} meta={`${project.role} · ${project.id}`}>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
    {project.screenshot ? <img src={sitePath(project.screenshot)} alt={`${project.title} 实际页面截图`} loading="lazy" className="aspect-[16/9] w-full rounded-[var(--yc-radius-sm)] border border-[var(--yc-line)] object-cover object-top" /> : null}
    <dl className="grid content-start gap-3 text-sm leading-relaxed">
      <div><dt className="yc-hud-text text-[10px] text-[var(--yc-dim)]">PROBLEM / 问题</dt><dd className="mt-1 text-[var(--yc-muted)]">{project.problem}</dd></div>
      <div><dt className="yc-hud-text text-[10px] text-[var(--yc-dim)]">ROLE / 职责</dt><dd className="mt-1 text-[var(--yc-muted)]">{project.role}</dd></div>
      <div><dt className="yc-hud-text text-[10px] text-[var(--yc-dim)]">DECISION / 决策</dt><dd className="mt-1 text-[var(--yc-muted)]">{project.decision}</dd></div>
      <div><dt className="yc-hud-text text-[10px] text-[var(--yc-dim)]">RESULT / 成果</dt><dd className="mt-1 text-[var(--yc-muted)]">{project.outcome}</dd></div>
    </dl>
    </div>
    <div className="flex flex-wrap gap-2">
      {project.links.demo ? <a className="algorithm-board-action algorithm-board-action-primary" href={sitePath(project.links.demo)}>查看页面 <ArrowRight className="h-4 w-4" /></a> : null}
      {project.links.repo ? <a className="algorithm-board-action" href={sitePath(project.links.repo)}>源码 <ArrowRight className="h-4 w-4" /></a> : null}
      {project.links.case ? <a className="algorithm-board-action" href={sitePath(project.links.case)}>案例说明 <ArrowRight className="h-4 w-4" /></a> : null}
      {onOpen ? <button type="button" className="algorithm-board-action" onClick={onOpen}>档案详情 <ArrowRight className="h-4 w-4" /></button> : null}
    </div>
  </ArchiveCard>;
}
