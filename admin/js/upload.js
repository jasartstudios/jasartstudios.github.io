/** Saves a picked file to the repository under a tidy name and returns that name. */
export async function uploadFile(client, dir, accept, file) {
  if (file.size > 900_000) throw new Error('Keep files under 900 KB so pages load quickly.');
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-');
  if (!accept.split(',').some((type) => safe.endsWith(type))) throw new Error(`Choose one of these file types: ${accept.replaceAll(',', ' ')}`);
  const existing = (await client.list(dir)).find((f) => f.name === safe);
  await client.upload(`${dir}/${safe}`, new Uint8Array(await file.arrayBuffer()), existing?.sha);
  return safe;
}

export const IMAGE_TYPES = '.png,.jpg,.jpeg,.webp,.gif,.svg';
