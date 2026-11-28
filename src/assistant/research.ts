import { record, words } from './artifacts';
import type { Inquiry } from './inquiry';

export type Source = {
  site: 'wiki' | 'ibge';
  title: string;
  url: string;
  excerpt: string;
  published?: string;
};
export type Readings = { at: string; sources: Source[] };
export const publishers = { wiki: 'Wikipédia · PT', ibge: 'Agência IBGE Notícias' };
const maxSources = 3,
  maxExcerpt = 640;
const wiki = 'https://pt.wikipedia.org/w/api.php',
  agency = 'https://servicodados.ibge.gov.br/api/v3/noticias/';
function allowedLink(site: Source['site'], raw: unknown): raw is string {
  if (!words(raw, 750)) return false;
  if (site === 'wiki') return /^https:\/\/pt\.wikipedia\.org\/\?curid=[1-9]\d{0,12}$/.test(raw);
  try {
    const u = new URL(raw);
    return (
      u.origin === 'https://agenciadenoticias.ibge.gov.br' &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      /^\/agencia-[\w/%.-]+$/.test(u.pathname)
    );
  } catch {
    return false;
  }
}
// Validate both API results and sessionStorage again before creating any link.
function source(value: unknown): Source | null {
  if (
    !record(value) ||
    (value.site !== 'wiki' && value.site !== 'ibge') ||
    !allowedLink(value.site, value.url) ||
    !words(value.title, 180) ||
    !words(value.excerpt, maxExcerpt, 20)
  )
    return null;
  const { site, url, title, excerpt } = value;
  return {
    site,
    url,
    title,
    excerpt,
    ...(typeof value.published === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(value.published)
      ? { published: value.published }
      : {}),
  };
}
export function readReadings(raw: unknown): Readings | undefined {
  if (
    !record(raw) ||
    typeof raw.at !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(raw.at) ||
    raw.at.length > 28 ||
    !Number.isFinite(Date.parse(raw.at)) ||
    !Array.isArray(raw.sources) ||
    !raw.sources.length ||
    raw.sources.length > maxSources
  )
    return;
  const sources = raw.sources.map(source);
  if (
    !sources.every((s): s is Source => s !== null) ||
    new Set(sources.map((s) => s.url)).size !== sources.length
  )
    return;
  return { at: raw.at, sources };
}
const plain = (v: unknown, max: number) =>
  typeof v === 'string'
    ? v
        .slice(0, max * 5)
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';
async function get(
  base: string,
  params: Record<string, string>,
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  const url = new URL(base);
  url.search = new URLSearchParams(params).toString();
  const res = await fetch(url, {
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    signal,
  });
  if (!res.ok) throw Error('consulta indisponível');
  const data: unknown = await res.json();
  if (!record(data) || data.error) throw Error('resposta inválida');
  return data;
}
async function encyclopedia(query: string, signal: AbortSignal) {
  const data = await get(
    wiki,
    {
      action: 'query',
      format: 'json',
      formatversion: '2',
      origin: '*',
      generator: 'search',
      gsrnamespace: '0',
      gsrsearch: query,
      gsrlimit: '3',
      prop: 'extracts',
      exintro: '1',
      explaintext: '1',
      exchars: String(maxExcerpt),
      exlimit: '3',
    },
    signal,
  );
  const pages = record(data.query) ? data.query.pages : undefined;
  if (pages === undefined) return [];
  if (!Array.isArray(pages)) throw Error('páginas inválidas');
  return pages
    .filter(record)
    .slice(0, 3)
    .sort((a, b) => Number(a.index ?? 0) - Number(b.index ?? 0))
    .map((p) =>
      source({
        site: 'wiki',
        title: plain(p.title, 180),
        url:
          p.ns === 0 && Number.isSafeInteger(p.pageid)
            ? `https://pt.wikipedia.org/?curid=${p.pageid}`
            : '',
        excerpt: plain(p.extract, maxExcerpt),
      }),
    )
    .filter((s): s is Source => !!s);
}
async function news(term: string, signal: AbortSignal) {
  const data = await get(agency, { busca: term, qtd: '2' }, signal);
  if (!Array.isArray(data.items)) throw Error('notícias inválidas');
  return data.items
    .slice(0, 2)
    .filter(record)
    .map((p) =>
      source({
        site: 'ibge',
        title: plain(p.titulo, 180),
        url: p.link,
        excerpt: plain(p.introducao, maxExcerpt),
        published: plain(p.data_publicacao, 10).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1'),
      }),
    )
    .filter((s): s is Source => !!s);
}
export async function research(plan: Inquiry, signal: AbortSignal): Promise<Readings> {
  if (!plan.query || plan.pause) throw Error('A pesquisa precisa de um tema público.');
  signal.throwIfAborted();
  const controller = new AbortController(),
    stop = () => controller.abort(),
    timer = setTimeout(stop, 8500);
  signal.addEventListener('abort', stop, { once: true });
  try {
    const results = await Promise.allSettled([
      ...(plan.ibge ? [news(plan.ibge, controller.signal)] : []),
      encyclopedia(plan.query, controller.signal),
    ]);
    signal.throwIfAborted();
    const sources = [
      ...new Map(
        results.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).map((s) => [s.url, s]),
      ).values(),
    ].slice(0, maxSources);
    if (!sources.length)
      throw new Error(
        results.some((r) => r.status === 'rejected')
          ? 'Não consegui consultar as fontes necessárias agora. Seu texto continua aqui; tente mais tarde.'
          : 'Não encontrei uma fonte com informação suficiente. Tente especificar o assunto, o lugar ou o período.',
      );
    return { at: new Date().toISOString(), sources };
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}
