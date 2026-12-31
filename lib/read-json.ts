// Enforce the actual byte budget before decoding or allocating the parsed object.
export async function readJSON(
  request: Request,
  max: number,
): Promise<unknown> {
  const input = request.body?.getReader();
  if (!input) throw new Error("Missing body");
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    while (true) {
      const result = await input.read();
      if (result.done) break;
      size += result.value.length;
      if (size > max) {
        await input.cancel();
        throw new RangeError("Too large");
      }
      chunks.push(result.value);
    }
  } finally {
    input.releaseLock();
  }
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(
      Buffer.concat(chunks, size),
    ),
  );
}
