/** The colors and texts of a template, after the user's changes. */
export type Look = {
  paper: string;
  ink: string;
  title: string;
  subtitle: string;
};

/** Draws one line of text and makes it smaller if it is too wide. */
export function fit(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  family: string,
  width: number,
  style = "",
) {
  c.font = `${style} ${size}px ${family}`;
  const wide = c.measureText(text).width;
  if (wide > width)
    c.font = `${style} ${Math.floor((size * width) / wide)}px ${family}`;
  c.fillText(text, x, y, width);
}
