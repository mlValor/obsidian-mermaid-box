import { prepareSvgForExport } from "./svg-export";

export type PngExportScale = 1 | 2 | 3 | 4 | 5;

export interface PngExportOptions {
  readonly scale: PngExportScale;
  readonly background?: string;
}

export interface RasterizedPng {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

export async function rasterizeSvgToPng(
  source: SVGSVGElement,
  options: PngExportOptions
): Promise<RasterizedPng> {
  await waitForFonts();
  const prepared = prepareSvgForExport(source, {
    background: options.background,
    rasterizationSafe: true
  });
  const width = Math.max(1, Math.round(prepared.width * options.scale));
  const height = Math.max(1, Math.round(prepared.height * options.scale));
  const markup = new XMLSerializer().serializeToString(prepared.svg);
  const svgBlob = new Blob([markup], { type: "image/svg+xml" });
  const url = URL.createObjectURL(svgBlob);
  const image = new Image();
  image.decoding = "async";
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  try {
    await loadImage(image, url);
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("PNG export requires a 2D canvas context.");
    }
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const blob = await canvasToBlob(canvas);
    return { blob, width, height };
  } finally {
    URL.revokeObjectURL(url);
    image.removeAttribute("src");
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function waitForFonts(): Promise<void> {
  if (typeof document.fonts?.ready?.then !== "function") {
    return;
  }
  await document.fonts.ready;
}

function loadImage(image: HTMLImageElement, url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    image.onload = () => {
      image.onload = null;
      image.onerror = null;
      resolve();
    };
    image.onerror = () => {
      image.onload = null;
      image.onerror = null;
      reject(new Error("The browser could not decode the exported SVG."));
    };
    image.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("The browser could not encode the PNG image."));
      }
    }, "image/png");
  });
}
