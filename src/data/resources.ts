export type ResourceItem = {
  id: string;
  type: string;
  title: string;
  summary: string;
  tags: string[];
  clearance: "PUBLIC" | "LIMITED" | "RESTRICTED";
  link: string;
};

// Resources depot (curated subset)
export const RESOURCES: ResourceItem[] = [];
