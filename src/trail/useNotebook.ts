import { useScopedRecord } from '../useScopedRecord';

export function useNotebook<T>(
  drafts: Map<string, unknown>,
  scope: string,
  section: string,
  restore: (v: unknown) => T,
) {
  return useScopedRecord(
    drafts,
    `sistema-prisma:trilha:v1:${scope}:${section}`,
    'localStorage',
    restore,
  );
}
