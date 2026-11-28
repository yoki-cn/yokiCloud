export type ProjectType = {
  key: string;
  label: string;
};

export type ProjectLinks = {
  demo: string;
  repo: string;
  case: string;
};

export type Project = {
  id: string;
  type: string;
  title: string;
  tagline: string;
  year: string;
  role: string;
  status: string;
  stack: string[];
  highlights: string[];
  links: ProjectLinks;
  problem: string;
  decision: string;
  outcome: string;
  screenshot?: string;
};

export const PROJECT_TYPES: ProjectType[] = [
  { key: "all", label: "ALL" },
  { key: "web", label: "WEB" },
  { key: "app", label: "APP" },
  { key: "mini", label: "MINI" },
  { key: "design", label: "DESIGN" },
  { key: "research", label: "RESEARCH" },
];

export const PROJECTS: Project[] = [
  {
    id: "p-04",
    type: "design",
    title: "Yoki Cloud UI Kit",
    tagline: "本站使用的终端档案式组件库。",
    year: "2024",
    role: "组件设计与前端实现",
    status: "LIBRARY",
    stack: ["Astro", "React", "Tailwind", "Tokens"],
    highlights: [
      "深浅主题 token",
      "切角面板与 HUD 标签",
      "列表、空态和动作按钮规范",
    ],
    problem: "算法板库、文章和管理页面需要共享清晰的状态与深浅主题。",
    decision: "将颜色与焦点映射到语义 Token，组件保持终端面板和纸面索引两种现有表达。",
    outcome: "已在本站首页、板库、文章与 UI Kit 页面复用，公开页面可直接操作和核对。",
    screenshot: "/project-ui-kit.png",
    links: {
      demo: "/ui-kit/",
      repo: "",
      case: "",
    },
  },
];
