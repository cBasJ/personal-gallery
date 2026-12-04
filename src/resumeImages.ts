import { preload } from "react-dom";
import manifest from "./resume-image-manifest.json";

type ImageDimensions = { width: number; height: number; variants: number[] };
const images: Record<string, ImageDimensions> = manifest;

export const resumeImageSizes = {
  launchpad: "(max-width: 1200px) 74px, (max-width: 2460px) 6.1vw, 150px",
  gallery: "(max-width: 639px) 47vw, (max-width: 1120px) 172px, (max-width: 2300px) 15.5vw, 360px",
  project: "(max-width: 639px) 90vw, (max-width: 1120px) 405px, (max-width: 2300px) 24vw, 550px",
  screenshot: "(max-width: 639px) 90vw, (max-width: 1120px) 260px, 360px",
  portrait: "(max-width: 763px) 84px, (max-width: 1490px) 11vw, 164px",
  viewer: "(max-width: 1500px) 94vw, 1440px",
};

type ImageSlot = keyof typeof resumeImageSizes;

export function canSpeculateImages() {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return !connection?.saveData && !["slow-2g", "2g"].includes(connection?.effectiveType ?? "");
}

export function resumeImage(src: string, slot: ImageSlot) {
  const image = images[src];
  if (!image) return { src };

  const path = (width: number) => `/media${src}-${width}.webp`;
  const fallback = slot === "project" ? image.variants[1] ?? image.variants[0] : image.variants[0];
  return {
    src: path(fallback),
    srcSet: image.variants.map((width) => `${path(width)} ${width}w`).join(", "),
    sizes: resumeImageSizes[slot],
    width: image.width,
    height: image.height,
  };
}

export function preloadResumeImage(src: string, slot: ImageSlot, priority: "low" | "auto" = "low") {
  if (priority === "low" && !canSpeculateImages()) return;
  const image = resumeImage(src, slot);
  preload(image.src, {
    as: "image",
    imageSrcSet: image.srcSet,
    imageSizes: image.sizes,
    fetchPriority: priority,
  });
}
