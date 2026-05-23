import base64 from 'react-native-base64';

function guessMime(uri) {
  const lower = (uri || '').toLowerCase();
  if (lower.includes('.png')) return 'image/png';
  if (lower.includes('.webp')) return 'image/webp';
  if (lower.includes('.gif')) return 'image/gif';
  if (lower.includes('.heic') || lower.includes('.heif')) return 'image/heic';
  return 'image/jpeg';
}

function isRemoteUrl(uri) {
  return /^https?:\/\//i.test(uri || '');
}

function isVideoUri(uri) {
  return /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(uri || '');
}

/**
 * OpenAI vision requires https URLs or data: URLs — not file:// from the device.
 */
export async function uriToDataUrl(uri) {
  const response = await fetch(uri);
  const buffer = await response.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const encoded = base64.encode(binary);
  const mime = response.headers?.get?.('content-type') || guessMime(uri);
  return `data:${mime.split(';')[0] || guessMime(uri)};base64,${encoded}`;
}

export { isVideoUri };

export async function resolveAttachmentForVision(uri) {
  if (!uri) return null;
  if (isVideoUri(uri)) return null;
  if (isRemoteUrl(uri)) return uri;
  return uriToDataUrl(uri);
}
