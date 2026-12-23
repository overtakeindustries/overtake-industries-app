const MAX_EDGE = 1600;
const MAX_DATA_URL = 1_350_000;

function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read that photo."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not read that photo."));
    image.src = src;
  });
}

export async function compressImageFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Upload a JPEG, PNG, WebP, or GIF photo.");
  const original = await readFile(file);
  try {
    const image = await loadImage(original);
    const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return original;
    context.drawImage(image, 0, 0, width, height);
    let quality = 0.82;
    let output = canvas.toDataURL("image/jpeg", quality);
    while (output.length > MAX_DATA_URL && quality > 0.5) {
      quality -= 0.08;
      output = canvas.toDataURL("image/jpeg", quality);
    }
    if (output.length > MAX_DATA_URL) throw new Error("That photo is still too large after compression. Try a smaller image.");
    return output;
  } catch (error) {
    if (original.length <= MAX_DATA_URL && /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(original)) return original;
    throw error instanceof Error ? error : new Error("Could not compress that photo.");
  }
}
