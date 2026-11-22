const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/*
  Sends one image to the server as the raw request body and returns its public address
  ("/uploads/….jpg"). The checks here only save a round trip: the server checks again.
  Errors are thrown as plain Errors with a message that is safe to show.
*/
export async function uploadImage(file) {
  if (!TYPES.includes(file.type))
    throw new Error(
      `${file.name}: only JPEG, PNG and WebP images are accepted.`,
    );
  if (file.size > MAX_BYTES)
    throw new Error(
      `${file.name} is larger than 5 MB. Export a smaller version.`,
    );

  let response;
  try {
    response = await fetch('/api/admin/uploads', {
      method: 'POST',
      headers: { 'Content-Type': file.type, 'X-Requested-With': 'meridiem' },
      body: file,
    });
  } catch {
    throw new Error(
      'Could not reach the server. Check your connection and try again.',
    );
  }

  const body = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(body?.error?.message ?? `Upload of ${file.name} failed.`);
  return body.url;
}
