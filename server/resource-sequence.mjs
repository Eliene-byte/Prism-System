import manifest from '../shared/acervo.json' with { type: 'json' };
const publicIds = new Set(manifest.flatMap((group) => Object.values(group.recursos)));
// A route is an ordered list of public catalog keys, never HTML, uploads or arbitrary URLs.
export function validateSequence(value) {
  if (
    !Array.isArray(value) ||
    value.length > 6 ||
    value.some((id) => !publicIds.has(id)) ||
    new Set(value).size !== value.length
  )
    throw Object.assign(new Error('Escolha até seis materiais diferentes do acervo Prisma.'), {
      status: 400,
    });
  return value;
}
