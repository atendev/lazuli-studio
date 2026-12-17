import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import monoLatin from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url";
import literataLatin from "@fontsource-variable/literata/files/literata-latin-opsz-normal.woff2?url";
import "./fonts.css";

export function preloadLatinFonts(head: HTMLHeadElement = document.head) {
  for (const href of [interLatin, literataLatin, monoLatin]) {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "font";
    link.type = "font/woff2";
    link.crossOrigin = "anonymous";
    link.href = href;
    head.append(link);
  }
}
