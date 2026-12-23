/** Instagram only takes JPEG up to 1440px wide, so images are converted in the browser before upload. */
export async function prepareImage(file: File, maxWidth = 1440): Promise<File> {
  if (typeof createImageBitmap !== "function") return file;
  const bmp = await createImageBitmap(file);
  if (file.type === "image/jpeg" && bmp.width <= maxWidth && file.size < 8 * 1024 * 1024) return file;
  const scale = Math.min(1, maxWidth / bmp.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white"; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.92));
  if (!blob) throw new Error("validation.media.type");
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "image"}.jpg`, { type: "image/jpeg" });
}
