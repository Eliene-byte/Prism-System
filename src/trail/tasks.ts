import { isDay, isUUID, validResource, type Resource, type Session } from './plan';

export const LIMIT = 200;
export type Task = { id: string; title: string; date: string; done: boolean; resource?: Resource };
export function readTask(raw: unknown): Task | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Task;
  if (
    typeof t.id !== 'string' ||
    !(isUUID(t.id) || (/-[0-5]$/.test(t.id) && isUUID(t.id.slice(0, -2)))) ||
    typeof t.title !== 'string' ||
    !t.title.trim() ||
    t.title.length > 160 ||
    typeof t.done !== 'boolean' ||
    !(t.date === '' || isDay(t.date))
  )
    return null;
  const resource =
    t.resource && validResource(t.resource)
      ? { skill: t.resource.skill, kind: t.resource.kind }
      : undefined;
  return {
    id: t.id,
    title: t.title.trim(),
    date: t.date,
    done: t.done,
    ...(resource && { resource }),
  };
}
export function readTasks(raw: unknown): Task[] {
  const items = Array.isArray(raw) ? raw.map(readTask).filter((t): t is Task => !!t) : [];
  return [...new Map(items.map((t) => [t.id, t])).values()].slice(0, LIMIT);
}
export const toTask = (s: Session): Task => ({
  id: s.id,
  title: `${s.review ? 'Revisar' : 'Estudar'}: ${s.skill.title}`,
  date: s.date,
  done: false,
  resource: s.resource,
});
export function addMissing(current: Task[], incoming: Task[]) {
  const seen = new Set(current.map((t) => t.id));
  const more = incoming.filter((t) => !seen.has(t.id));
  if (current.length + more.length > LIMIT)
    throw new Error(
      `A lista comporta até ${LIMIT} tarefas. Remova algumas antes de acrescentar outras.`,
    );
  return [...current, ...more];
}
