export type Mastery = 0 | 1 | 2 | 3 | 4;
export type Operation =
  | "study"
  | "backfill"
  | "correction"
  | "batchComplete"
  | "reset"
  | "structureChange";
export interface Entity {
  id: string;
  createdAt: string;
  updatedAt: string;
}
export interface Subject extends Entity {
  name: string;
  weight: number;
  order: number;
  deleted?: boolean;
}
export interface KnowledgeNode extends Entity {
  subjectId: string;
  parentId: string | null;
  type: "chapter" | "point";
  name: string;
  totalPages: number | null;
  startPage?: number;
  endPage?: number;
  mastery: Mastery;
  note: string;
  order: number;
  deleted?: boolean;
}
export interface StudyRound extends Entity {
  name: string;
  order: number;
  archived: boolean;
}
export interface Progress {
  roundId: string;
  pointId: string;
  pages: number;
  highWater: number;
  firstAt?: string;
  lastAt?: string;
  completedAt?: string;
}
export interface Scope {
  roundId: string;
  targetId: string;
}
export interface Goal extends Entity {
  roundId: string;
  targetId: string;
  deadline: string;
  completedAt?: string;
}
export interface StudyLog extends Entity {
  roundId: string;
  subjectId: string;
  date: string;
  minutes: number;
  note: string;
  voided: boolean;
}
export interface Change extends Entity {
  roundId: string;
  subjectId: string;
  pointId: string;
  logId?: string;
  before: number;
  after: number;
  date: string;
  operation: Operation;
  credited: number;
  completed: boolean;
  correctedChangeId?: string;
}
export interface MasteryChange extends Entity {
  pointId: string;
  roundId: string;
  before: Mastery;
  after: Mastery;
  note: string;
}
export interface Aggregate {
  pages: number;
  total: number;
  points: number;
  completed: number;
  unconfigured: number;
  excluded: number;
  ratio: number | null;
}
export interface Snapshot extends Entity {
  date: string;
  roundId: string;
  reason: string;
  revision: number;
  overall: number | null;
  subjects: { id: string; name: string; weight: number; progress: Aggregate }[];
}
export interface StudyData {
  schema: 2;
  subjects: Subject[];
  nodes: KnowledgeNode[];
  rounds: StudyRound[];
  progress: Progress[];
  scopes: Scope[];
  goals: Goal[];
  logs: StudyLog[];
  changes: Change[];
  masteryHistory: MasteryChange[];
  snapshots: Snapshot[];
  settings: {
    defaultRoundId: string;
    examDate: string;
    dueDays: number;
    backupDays: number;
    dateFormat: "iso" | "local";
  };
  meta: {
    revision: number;
    savedAt: string | null;
    backupAt: string | null;
    backupRevision: number | null;
    importedAt: string | null;
  };
}
export const masteryLabels = [
  "未评估",
  "陌生",
  "薄弱",
  "基本掌握",
  "熟练掌握",
] as const;
export const operationLabels: Record<Operation, string> = {
  study: "正常学习",
  backfill: "历史补录",
  correction: "错误纠正",
  batchComplete: "批量完成",
  reset: "进度重置",
  structureChange: "知识体系调整",
};
export const id = () => crypto.randomUUID();
export function entity(): Entity {
  const now = new Date().toISOString();
  return { id: id(), createdAt: now, updatedAt: now };
}
export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function emptyData(): StudyData {
  const round: StudyRound = {
    ...entity(),
    name: "基础学习",
    order: 0,
    archived: false,
  };
  return {
    schema: 2,
    subjects: [],
    nodes: [],
    rounds: [round],
    progress: [],
    scopes: [],
    goals: [],
    logs: [],
    changes: [],
    masteryHistory: [],
    snapshots: [],
    settings: {
      defaultRoundId: round.id,
      examDate: "",
      dueDays: 7,
      backupDays: 7,
      dateFormat: "iso",
    },
    meta: {
      revision: 0,
      savedAt: null,
      backupAt: null,
      backupRevision: null,
      importedAt: null,
    },
  };
}
