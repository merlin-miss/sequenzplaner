/* Claude-Artifact: Datenbank, KI und Downloads kommen aus window.claude.use() */
export const verfuegbar = () => typeof window.claude?.use === 'function';

export async function init() {
  const use = n => Promise.resolve(window.claude?.use?.(n)).catch(() => null);
  const [store, ai, files] = await Promise.all([use('db'), use('sample'), use('downloads')]);
  return {store, ai, files};
}
