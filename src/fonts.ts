import "@fontsource/caveat";
import "@fontsource/playfair-display";
import "@fontsource/playfair-display/700.css";
import "@fontsource/bangers";

export const fonts = {
  Lobster: "Lobster, cursive",
  Handwriting: "Caveat, cursive",
  Elegant: '"Playfair Display", serif',
  Comic: "Bangers, cursive",
  Modern: '"Space Grotesk Variable", sans-serif',
  Typewriter: "monospace",
} as const;
export type Font = keyof typeof fonts;

/** A canvas does not wait for fonts, so load them before drawing. */
export async function loadFonts(text: string) {
  const styles = Object.values(fonts).map((family) => `20px ${family}`);
  styles.push(`bold 20px ${fonts.Elegant}`);
  await Promise.allSettled(
    styles.map((font) => document.fonts.load(font, `Aa ${text}`)),
  );
}
