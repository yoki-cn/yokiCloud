import type { ComponentType } from "react";
import type { DayActivity } from "./calculations";
import type { Aggregate, KnowledgeNode, StudyData } from "./model";
import type { StudyCommand } from "./commands";
import type { ActivityFilter } from "./calculations";
import * as charts from "../../components/ui/study/Charts";
import * as controls from "../../components/ui/study/Controls";
import * as management from "../../components/ui/study/Management";
import type { Backup } from "./validation";

export interface StudyComponentContext {
  data: Readonly<StudyData>;
  roundId: string;
  subjectId?: string;
  disabled: boolean;
  dispatch: (command: StudyCommand) => Promise<void>;
  onSelectPoint: (pointId: string) => void;
  onSelectSubject: (subjectId: string) => void;
  onFilter: (filter: {
    status?: string;
    mastery?: number;
    date?: string;
  }) => void;
}
export interface StudyChartData {
  overall: number | null;
  subjects: { id: string; name: string; weight: number; progress: Aggregate }[];
  segments: {
    id: string;
    name: string;
    pages: number;
    total: number;
    width: number;
    fill: number;
    mastery: number;
  }[];
  status: { label: string; count: number; pages: number }[];
  mastery: { label: string; count: number }[];
  days: DayActivity[];
  trend: {
    date: string;
    at: string;
    reason: string;
    ratio: number | null;
    subjects: StudyData["snapshots"][number]["subjects"];
  }[];
  volume: DayActivity[];
  rounds: {
    id: string;
    name: string;
    subjects: { id: string; name: string; progress: Aggregate }[];
  }[];
  subjectActivity: {
    id: string;
    name: string;
    pages: number;
    minutes: number;
  }[];
}
export interface StudySlotProps extends StudyComponentContext {
  charts: StudyChartData;
  filter: ActivityFilter;
  nodes: KnowledgeNode[];
  pointId: string;
  grain: "day" | "week" | "month";
  query: string;
  stateFilter: string;
  masteryFilter: string;
  historyDate: string;
  onSelectLog: (id: string) => void;
  selectedLog: string;
  onActivityFilterChange: (value: ActivityFilter) => void;
  onGrainChange: (grain: "day" | "week" | "month") => void;
  storage: {
    status: "loading" | "saving" | "saved" | "failed";
    error: string;
    persistence: string;
    onExport: () => Promise<void>;
    onRetry: () => Promise<void>;
    onOpenSettings: () => void;
    onImport: () => void;
    onOpenUpdate: () => void;
    onClose: () => void;
    onOpenExport: () => void;
    onOpenRestore: () => void;
    onOpenReset: () => void;
    onRequestPersistence: () => Promise<void>;
    onRestore: (backup: Backup) => Promise<void>;
    onReset: () => Promise<void>;
    onDiscard: () => Promise<void>;
  };
}
// Business adapters register reusable UI-library components here.
export const studyComponentSlots: Record<
  | "OverallProgress"
  | "SubjectCardGrid"
  | "KnowledgeTree"
  | "SegmentedProgressBar"
  | "PageProgressEditor"
  | "MasterySelector"
  | "QuickStudyRecorder"
  | "LocalDataStatus"
  | "UpcomingGoals"
  | "StudyHistoryList"
  | "ProgressTrendChart"
  | "StudyStatusChart"
  | "MasteryDistributionChart"
  | "StudyHeatmap"
  | "StudyVolumeChart"
  | "StudyDurationChart"
  | "SubjectDistributionChart"
  | "RoundComparisonChart"
  | "KnowledgeNodeEditor"
  | "OutlineImporter"
  | "StudyRoundManager"
  | "SubjectEditor"
  | "GoalList"
  | "SubjectUpdater"
  | "SubjectTransfer"
  | "StudyExport"
  | "StudyRestore"
  | "StudyReset"
  | "BackupManager"
  | "StudyLogEditor"
  | "ChartFilter",
  ComponentType<StudySlotProps>
> = { ...charts, ...controls, ...management };
