import { BookOpen, ExternalLink, Shield, X } from "lucide-react";
import type { Project } from "../../data/projects";
import { sitePath } from "../../utils/sitePath";
import { AdminButton, HudChip, Modal, Pill } from "../ui";

export type ProjectDossierModalProps = { project: Project | null; onClose: () => void };

export default function ProjectDossierModal({ project, onClose }: ProjectDossierModalProps) {
  if (!project) return null;
  return <Modal open label={`DOSSIER / ${project.title}`} sublabel={`${project.id.toUpperCase()} / ${project.role}`} size="md" onClose={onClose}
    right={<AdminButton icon={X} onClick={onClose} aria-label="关闭项目档案">关闭</AdminButton>}>
    <div className="grid gap-5 text-[var(--yc-text)]">
      <div><HudChip tone="success">{project.status}</HudChip><h2 className="heading-main mt-2 text-2xl font-semibold">{project.title}</h2><p className="mt-2 text-sm text-[var(--yc-muted)]">{project.tagline}</p></div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {([["问题", project.problem], ["本人职责", project.role], ["关键决策", project.decision], ["成果", project.outcome]] as const).map(([label, value]) => <div key={label} className="rounded-[var(--yc-radius-md)] bg-[var(--yc-surface-inner)] p-3"><dt className="yc-hud-text text-[10px] text-[var(--yc-dim)]">{label}</dt><dd className="mt-2 text-sm leading-relaxed text-[var(--yc-text)]">{value}</dd></div>)}
      </dl>
      <div className="flex flex-wrap gap-2">{project.stack.map((item) => <Pill key={item}>{item}</Pill>)}</div>
      <div className="flex flex-wrap gap-2">
        {project.links.demo ? <a className="algorithm-board-action algorithm-board-action-primary" href={sitePath(project.links.demo)}><ExternalLink className="h-4 w-4" />查看页面</a> : null}
        {project.links.repo ? <a className="algorithm-board-action" href={sitePath(project.links.repo)}><Shield className="h-4 w-4" />源代码</a> : null}
        {project.links.case ? <a className="algorithm-board-action" href={sitePath(project.links.case)}><BookOpen className="h-4 w-4" />案例说明</a> : null}
      </div>
    </div>
  </Modal>;
}
