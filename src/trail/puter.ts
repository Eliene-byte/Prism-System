import { LIMIT, readTask, type Task } from './tasks';

// Load only after the user opens the Puter option. A website may already have
// the official SDK (e.g. when launched from Puter). No remote script at startup.
export async function loadPuter() {
  if (window.puter) return window.puter;
  // KV is read explicitly; this notebook does not subscribe to sockets.
  Object.assign(window, { puter_socket_enabled: false });
  return (await import('@heyputer/puter.js')).default;
}
export type SDK = Awaited<ReturnType<typeof loadPuter>>;
export type CloudList = { sdk: SDK; owner: string; name: string; prefix: string };
export class ChangedAccount extends Error {}
export async function connectList(
  sdk: SDK,
  scope: string,
  signal: AbortSignal,
): Promise<CloudList> {
  if (sdk.env !== 'app') {
    const result = await sdk.auth.signIn({ request_auth: true });
    if (!result.success) throw new Error('O acesso ao Puter não foi confirmado.');
  }
  signal.throwIfAborted();
  const me = await sdk.auth.getUser();
  if (!me.uuid || !me.username) throw new Error('Não foi possível confirmar a conta Puter.');
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`prisma-tarefas-v1:${scope}:${me.uuid}`),
  );
  const prefix =
    'prisma-tarefa:' +
    Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('') +
    ':';
  return { sdk, owner: me.uuid, name: me.username, prefix };
}
async function verify(list: CloudList, signal: AbortSignal) {
  signal.throwIfAborted();
  if (!list.sdk.auth.isSignedIn() || (await list.sdk.auth.getUser()).uuid !== list.owner)
    throw new ChangedAccount('A conta Puter mudou. Feche esta lista e conecte a conta desejada.');
  signal.throwIfAborted();
}
export async function cloudTasks(list: CloudList, signal: AbortSignal) {
  await verify(list, signal);
  const rows = await list.sdk.kv.list({
    pattern: list.prefix + '*',
    returnValues: true,
    limit: LIMIT + 1,
  });
  if (!Array.isArray(rows.items) || rows.items.length > LIMIT || rows.cursor)
    throw new Error('A lista no Puter excede o tamanho suportado. Nenhuma tarefa foi substituída.');
  const result: Task[] = [];
  for (const row of rows.items) {
    if (typeof row !== 'object' || !row || !('key' in row) || !('value' in row))
      throw new Error('Formato de lista não reconhecido.');
    const task = readTask(row.value);
    if (!task || row.key !== list.prefix + task.id)
      throw new Error('Uma tarefa no Puter tem formato desconhecido. O conteúdo foi preservado.');
    result.push(task);
  }
  signal.throwIfAborted();
  return result;
}
export async function writeTask(
  list: CloudList,
  t: Task,
  action: 'add' | 'toggle' | 'remove',
  signal: AbortSignal,
) {
  await verify(list, signal);
  const key = list.prefix + t.id;
  if (action === 'remove') {
    if (!(await list.sdk.kv.del(key))) throw new Error('A exclusão no Puter não foi confirmada.');
  } else {
    const ok = await list.sdk.kv.set(key, t, {
      disableSharing: true,
      onlyIfAbsent: action === 'add',
    });
    if (!ok && action !== 'add') throw new Error('A alteração no Puter não foi confirmada.');
  }
}
