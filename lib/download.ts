/**
 * Browser-side file download helper for blobs/Uint8Arrays produced by
 * device pulls and APK extraction. No uploads, no persistence.
 */
export function downloadBytes(
  bytes: Uint8Array,
  fileName: string,
  mime = "application/octet-stream",
): void {
  // Copy into a concrete ArrayBuffer: TS 5.x's BlobPart rejects a
  // Uint8Array<ArrayBufferLike> that could be backed by SharedArrayBuffer.
  const ab = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(ab).set(bytes);
  const blob = new Blob([ab], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
