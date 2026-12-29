/** The colors and texts of a template, after the user's changes. */
export type Look = {
  paper: string;
  ink: string;
  title: string;
  subtitle: string;
  radius: number;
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

export const corners = { Square: 0, Rounded: 48, "Extra round": 110 };
export type Corners = keyof typeof corners;

/** Copies one photo from the photo sheet, with optional round corners. */
export function photo(
  c: CanvasRenderingContext2D,
  sheet: HTMLCanvasElement,
  index: number,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  c.save();
  if (radius) {
    c.beginPath();
    c.roundRect(x, y, width, height, radius);
    c.clip();
  }
  c.drawImage(sheet, 60, 60 + index * 850, 1080, 810, x, y, width, height);
  c.restore();
}
