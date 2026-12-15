export interface ProcessedImageResult {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}

const MAX_RAW_FILE_BYTES = 20 * 1024 * 1024; // 20 MB before client resize
const MAX_DATA_URL_LENGTH = 185000; // Matches Firestore productImages 200k char ceiling safely
const VALID_DATA_URL_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Não foi possível ler esta imagem. Tente usar JPG, PNG ou WebP.'));
    img.src = src;
  });
}

function renderScaledCanvas(
  img: HTMLImageElement,
  maxDimension: number,
  fillBackground?: string
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const naturalW = img.naturalWidth || img.width || 800;
  const naturalH = img.naturalHeight || img.height || 600;
  const scale = Math.min(1, maxDimension / Math.max(naturalW, naturalH));
  const width = Math.max(1, Math.round(naturalW * scale));
  const height = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Navegador sem suporte ao processamento de imagem.');
  }

  if (fillBackground) {
    ctx.fillStyle = fillBackground;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  return { canvas, width, height };
}

export async function processProductImageFile(
  file: File
): Promise<ProcessedImageResult> {
  const looksLikeImage =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|avif|gif|heic|heif)$/i.test(file.name);

  if (!looksLikeImage) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('A imagem escolhida excede 20 MB. Selecione uma foto menor.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);

    const dimensions = [840, 680, 540, 420];
    const qualities = [0.84, 0.74, 0.62, 0.5];

    for (const maxDim of dimensions) {
      const { canvas: webpCanvas, width, height } = renderScaledCanvas(img, maxDim);

      for (const quality of qualities) {
        const webpUrl = webpCanvas.toDataURL('image/webp', quality);
        if (
          webpUrl.startsWith('data:image/webp;base64,') &&
          webpUrl.length <= MAX_DATA_URL_LENGTH &&
          VALID_DATA_URL_RE.test(webpUrl)
        ) {
          return {
            dataUrl: webpUrl,
            sizeKb: Math.max(1, Math.round((webpUrl.length * 3) / 4 / 1024)),
            width,
            height,
          };
        }
      }

      // Fallback to JPEG with dark studio backdrop if WebP is unsupported or oversized
      const { canvas: jpegCanvas } = renderScaledCanvas(img, maxDim, '#141418');
      for (const quality of qualities) {
        const jpegUrl = jpegCanvas.toDataURL('image/jpeg', quality);
        if (
          jpegUrl.startsWith('data:image/jpeg;base64,') &&
          jpegUrl.length <= MAX_DATA_URL_LENGTH &&
          VALID_DATA_URL_RE.test(jpegUrl)
        ) {
          return {
            dataUrl: jpegUrl,
            sizeKb: Math.max(1, Math.round((jpegUrl.length * 3) / 4 / 1024)),
            width,
            height,
          };
        }
      }
    }

    throw new Error(
      'Não foi possível otimizar esta foto dentro do limite permitido. Tente outra imagem.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
