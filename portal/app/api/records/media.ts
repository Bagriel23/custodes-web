const maxImageSize = 3 * 1024 * 1024;
const maxRequestSize = maxImageSize + 48_000;
export const mediaPath = (id: string) => `records/${id}`;

// The request length header is optional for streamed and chunked uploads.
export async function readForm(request: Request) {
  const headers = request.headers;
  if (!headers.get('content-type')?.startsWith('multipart/form-data;')) throw new Error('Envie o formulário da publicação.');
  if (Number(headers.get('content-length')) > maxRequestSize) throw new Error('A imagem deve ter até 3 MB.');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Formulário vazio.');
  const chunks: ArrayBuffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxRequestSize) { await reader.cancel(); throw new Error('A imagem deve ter até 3 MB.'); }
    chunks.push(new Uint8Array(value).buffer);
  }
  try { return await new Response(new Blob(chunks), { headers: { 'content-type': headers.get('content-type')! } }).formData(); }
  catch { throw new Error('Formulário inválido.'); }
}

type ImageHeader = { type: string; width: number; height: number };
function identify(bytes: Uint8Array): ImageHeader | null {
  if (bytes.length < 30) return null;
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number, n: number) => String.fromCharCode(...bytes.subarray(at, at + n));
  if (d.getUint32(0) === 0x89504e47 && d.getUint32(4) === 0x0d0a1a0a && d.getUint32(8) === 13 && tag(12, 4) === 'IHDR' && tag(bytes.length - 8, 4) === 'IEND') {
    return { type: 'image/png', width: d.getUint32(16), height: d.getUint32(20) };
  }
  if (tag(0, 4) === 'RIFF' && d.getUint32(4, true) + 8 === bytes.length && tag(8, 4) === 'WEBP') {
    const chunk = tag(12, 4);
    if (chunk === 'VP8X') {
      const width = 1 + (d.getUint32(23, true) >>> 8), height = 1 + (d.getUint32(26, true) >>> 8);
      return { type: 'image/webp', width, height };
    }
    if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const bits = d.getUint32(21, true);
      return { type: 'image/webp', width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff) };
    }
    if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      return { type: 'image/webp', width: d.getUint16(26, true) & 0x3fff, height: d.getUint16(28, true) & 0x3fff };
    }
  }
  if (d.getUint16(0) === 0xffd8 && d.getUint16(bytes.length - 2) === 0xffd9) {
    let offset = 2;
    while (offset + 8 < bytes.length && bytes[offset++] === 0xff) {
      while (offset < bytes.length && bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xda || offset + 7 >= bytes.length) break;
      const length = d.getUint16(offset);
      if (length < 2 || length > bytes.length - offset) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) return { type: 'image/jpeg', width: d.getUint16(offset + 5), height: d.getUint16(offset + 3) };
      offset += length;
    }
  }
  return null;
}
export async function readImage(file: Blob) {
  if (file.size > maxImageSize) throw new Error('A imagem deve ter até 3 MB.');
  const buffer = await file.arrayBuffer();
  const header = identify(new Uint8Array(buffer));
  if (!header) throw new Error('Escolha uma imagem JPEG, PNG ou WebP válida.');
  if (!header.width || !header.height || header.width > 6000 || header.height > 6000 || header.width * header.height > 20_000_000) throw new Error('Reduza a imagem para até 6.000 pixels por lado e 20 megapixels.');
  return { buffer, type: header.type };
}
