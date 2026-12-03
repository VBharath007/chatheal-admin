export interface ProcessedImageResult {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}

const MAX_INPUT_BYTES = 15 * 1024 * 1024;

function readFileRawDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read image file."));
    };
    reader.onerror = () => reject(new Error("Failed to read selected file."));
    reader.readAsDataURL(file);
  });
}

export async function processLocalImageUpload(
  file: File,
  maxWidth = 1000,
  maxHeight = 750,
  quality = 0.82,
): Promise<ProcessedImageResult> {
  if (!file.type || !file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (JPG, PNG, WebP, or SVG).");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("Selected image is too large. Please pick a file under 15 MB.");
  }

  if (file.type === "image/svg+xml") {
    const dataUrl = await readFileRawDataUrl(file);
    return {
      dataUrl,
      sizeKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
      width: 0,
      height: 0,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image file."));
      el.src = objectUrl;
    });

    const ratio = Math.min(1, maxWidth / img.width, maxHeight / img.height);
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      const raw = await readFileRawDataUrl(file);
      return {
        dataUrl: raw,
        sizeKb: Math.max(1, Math.round((raw.length * 0.75) / 1024)),
        width: img.width,
        height: img.height,
      };
    }

    ctx.drawImage(img, 0, 0, width, height);
    let dataUrl = canvas.toDataURL("image/webp", quality);
    if (!dataUrl.startsWith("data:image/webp")) {
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }

    return {
      dataUrl,
      sizeKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
