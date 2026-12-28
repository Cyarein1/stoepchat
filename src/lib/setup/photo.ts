/** Long side in pixels. Small print stays readable, and the upload stays small. */
const MAX_SIDE = 2200;

/**
 * Makes a photo a JPEG of a sensible size, in the browser. This also leaves out
 * hidden details that phones store in photos, such as where it was taken.
 */
export async function toJpeg(file: File): Promise<File> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // See-through screenshots would turn black.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("could not convert the photo");
  return new File([blob], file.name.replace(/(\.\w+)?$/, ".jpg"), { type: "image/jpeg" });
}
