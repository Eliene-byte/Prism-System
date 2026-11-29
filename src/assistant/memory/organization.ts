// Purely local sidebar metadata. Never add it to prompts, school evidence or
// memory passages (including the automatic title of a compacted thread).
export type Organization = { label?: string; project?: string; pinned?: true };
export const labelLimit = 72,
  projectLimit = 40;
export const tidyLabel = (s: string) =>
  s
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
export function organization(obj: Record<string, unknown>): Organization {
  const valid = (v: unknown, n: number) =>
    typeof v === 'string' && v.length <= n ? tidyLabel(v) : '';
  const label = valid(obj.label, labelLimit),
    project = valid(obj.project, projectLimit);
  return {
    ...(label ? { label } : {}),
    ...(project ? { project } : {}),
    ...(obj.pinned === true ? { pinned: true as const } : {}),
  };
}
export function pinnedFirst<T extends Organization>(items: T[]): T[] {
  return [...items.filter((t) => t.pinned), ...items.filter((t) => !t.pinned)];
}
