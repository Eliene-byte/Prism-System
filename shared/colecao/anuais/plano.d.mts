export type AnnualChapter = {
  serial: number;
  index: number;
  title: string;
  first: number;
  last: number;
};
export type AnnualArea = { name: string; first: number; last: number; chapters: AnnualChapter[] };
export function plan(id: string): { total: number; count: number; areas: AnnualArea[] };
export function locate(
  id: string,
  n: number,
): { area: AnnualArea; chapter: AnnualChapter } | undefined;
