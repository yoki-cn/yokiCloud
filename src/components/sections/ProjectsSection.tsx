import type { Project, ProjectType } from "../../data/projects";
import {
  ExtRouteTag,
  ProjectCase,
  SectionTitle,
  SystemState,
} from "../ui";

export type ProjectsSectionProps = {
  isLight: boolean;
  projectTypes: ProjectType[];
  filteredProjects: Project[];
  activeType: string;
  onSelectType: (type: string) => void;
  onSelectProject: (project: Project) => void;
  archiveUrl: string;
};

export default function ProjectsSection({
  isLight,
  filteredProjects,
  onSelectProject,
  archiveUrl,
}: ProjectsSectionProps) {
  return (
    <section id="projects" className="py-10 md:py-14">
      <div className="flex flex-col gap-6">
        <SectionTitle
          isLight={isLight}
          kicker="PRIMARY ARCHIVE / 主档案"
          title="作品档案"
          right={
            <div className="flex flex-wrap justify-end gap-2">
              <ExtRouteTag href="/ui-kit/" code="KIT" label="UI LIBRARY" />
              <ExtRouteTag href={archiveUrl} code="EXT-01" label="OPEN ARCHIVE" />
            </div>
          }
          desc="本站组件库的实际案例：说明问题、职责、决策和已实现的页面。"
        />

        <div className="grid gap-4">
          {filteredProjects.length ? (
            filteredProjects.map((p) => <ProjectCase key={p.id} project={p} onOpen={() => onSelectProject(p)} />)
          ) : (
            <SystemState
              className="sm:col-span-2 lg:col-span-3"
              title="没有匹配的项目档案"
              desc="调整类型过滤器后，项目档案会在这里重新同步。"
            />
          )}
        </div>
      </div>
    </section>
  );
}
