import { toPng } from "html-to-image";

async function waitForCardImages(element: HTMLElement): Promise<void> {
  const imgs = Array.from(element.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      try {
        if (!img.complete) {
          await new Promise<void>((res) => {
            img.addEventListener("load", () => res(), { once: true });
            img.addEventListener("error", () => res(), { once: true });
            setTimeout(res, 3000);
          });
        }
        if (typeof img.decode === "function") {
          await img.decode();
        }
      } catch {
        // Proceed even if an individual image decode warns
      }
    })
  );
}

export async function renderProductCardToPngDataUrl(
  element: HTMLElement | null
): Promise<string | null> {
  if (!element) return null;

  await waitForCardImages(element);

  return toPng(element, {
    pixelRatio: 3,
    cacheBust: false,
  });
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function dataUrlToPngFile(
  dataUrl: string,
  filename: string
): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: "image/png" });
}
