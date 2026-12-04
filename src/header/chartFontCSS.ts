import { blobToDataURL } from "../addCoverArt/blobToDataURL";

export async function getChartFontCSS(chart: HTMLElement): Promise<string> {
  const families = getComputedStyle(chart).fontFamily.split(",");
  if (!families.some((family) => /^["']?Inter["']?$/i.test(family.trim()))) {
    return "";
  }

  // Supply self-contained font faces so html-to-image skips stylesheet discovery.
  const faces = await Promise.all(
    Object.entries({ Regular: 400, Medium: 500, SemiBold: 600 }).map(
      async ([face, weight]) => {
        const response = await fetch(`/fonts/woff2/Inter-${face}.woff2?v=3.19`);
        if (!response.ok) throw new Error(`Could not load Inter ${face}`);
        const url = await blobToDataURL(await response.blob());
        return `@font-face { font-family: Inter; font-weight: ${weight}; src: url("${url}") format("woff2"); }`;
      }
    )
  );
  return faces.join("\n");
}
