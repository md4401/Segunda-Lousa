import "server-only";


import sharp from "sharp";
import { mathjax } from "mathjax-full/js/mathjax.js";
import { TeX } from "mathjax-full/js/input/tex.js";
import { SVG } from "mathjax-full/js/output/svg.js";
import { liteAdaptor } from "mathjax-full/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "mathjax-full/js/handlers/html.js";
import { AllPackages } from "mathjax-full/js/input/tex/AllPackages.js";

/** LaTeX → PNG (fundo transparente), pelo MathJax (SVG) e sharp. Sem rede e sem LaTeX instalado. */
const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const doc = mathjax.document("", {
  InputJax: new TeX({ packages: AllPackages.filter((p) => p !== "html" && p !== "require" && p !== "autoload") }),
  OutputJax: new SVG({ fontCache: "none" }),
});

export const LATEX_MAX = 500;
const EX = 8; // px por "ex" (≈ fonte de 16 px)

export async function renderFormula(latex: string): Promise<{ png: Buffer; width: number; height: number }> {
  const src = latex.trim();
  if (!src) throw new Error("Escreva a fórmula.");
  if (src.length > LATEX_MAX) throw new Error(`A fórmula pode ter até ${LATEX_MAX} caracteres.`);
  const node = doc.convert(src, { display: true });
  const html = adaptor.innerHTML(node);
  if (/data-mjx-error|merror/.test(html)) {
    const m = /data-mjx-error="([^"]*)"/.exec(html);
    throw new Error(`Fórmula inválida${m ? `: ${m[1]}` : ""}.`);
  }
  let svg = adaptor.outerHTML(adaptor.firstChild(node) as never);
  const num = (a: string) => { const r = new RegExp(`${a}="([\\d.]+)ex"`).exec(svg); return r ? parseFloat(r[1]) * EX : 0; };
  const w = Math.max(4, Math.ceil(num("width"))), h = Math.max(4, Math.ceil(num("height")));
  svg = svg.replace(/(width|height)="[\d.]+ex"/g, (_, a) => `${a}="${a === "width" ? w : h}"`).replace(/currentColor/g, "#000");
  const scale = 3; // nítido no PDF
  const out = sharp(Buffer.from(svg), { density: 72 * scale }).resize({ width: w * scale }).extend({ top: 6, bottom: 6, left: 6, right: 6, background: { r: 255, g: 255, b: 255, alpha: 0 } }).png();
  const { data, info } = await out.toBuffer({ resolveWithObject: true });
  return { png: data, width: info.width, height: info.height };
}
