import { paint, type Border, type Filter } from "./strip";
import { ticket, ticketPage } from "./ticket";
import {
  keepsakes,
  drawKeepsake,
  keepsakePage,
  type Keepsake,
} from "./keepsakes";
import { corners, fit, photo, type Corners, type Look } from "./look";
import { fonts, type Font } from "./fonts";

export type Template = "Classic" | "Theater Ticket" | Keepsake;
export const templates: Template[] = [
  "Classic",
  "Theater Ticket",
  ...(Object.keys(keepsakes) as Keepsake[]),
];
export const groups: Record<string, Template[]> = {
  All: templates,
  Family: [
    "Family Album",
    "New Baby",
    "Mother's Day",
    "Father's Day",
    "Sunny Days",
  ],
  Couple: [
    "Love Letter",
    "Our Story",
    "Date Night",
    "Valentine",
    "Engagement",
    "Wedding",
    "Anniversary",
  ],
  Celebration: ["Birthday", "Graduation", "Ramadan", "Eid", "Christmas"],
  "Fun & simple": [
    "Classic",
    "Minimal",
    "Theater Ticket",
    "Retro Film",
    "Comic Book",
    "Newspaper",
    "Travel Postcard",
    "Flower Garden",
    "Autumn",
  ],
};
export const layouts = ["Strip", "Grid", "Horizontal", "Polaroid"] as const;
export const stickers = {
  Hearts: "♥",
  Flowers: "✿",
  Stars: "★",
  Sparkles: "✦",
};
export const emojis = {
  "Heart eyes": "😍",
  Laughing: "😂",
  "Party face": "🥳",
  Cool: "😎",
  Kiss: "😘",
  Crown: "👑",
  Cake: "🎂",
  Balloon: "🎈",
  Confetti: "🎉",
  Rainbow: "🌈",
  Sun: "☀️",
  Rose: "🌹",
  Cat: "🐱",
  Dog: "🐶",
  Fire: "🔥",
  Camera: "📸",
};
export type Sticker = keyof typeof stickers | keyof typeof emojis | "Picture";
/** The position is a part of the picture size, so it works in all layouts. */
export type Placed = {
  name: Sticker;
  x: number;
  y: number;
  scale: number;
  angle: number;
  /** Only for the Picture sticker. */
  picture?: HTMLCanvasElement;
};
export const stickerSize = 150;

/** Puts new stickers in the corners first. */
export function place(
  name: Sticker,
  index: number,
  width = 1200,
  height = 3480,
): Placed {
  const inset = 100 + 90 * (Math.floor(index / 4) % 5);
  const x = index % 2 ? width - inset : inset;
  const y = index % 4 < 2 ? 110 : height - 95;
  return {
    name,
    x: x / width,
    y: y / height,
    scale: 1,
    angle: index % 2 ? 12 : -12,
  };
}

/** The sticker center in pixels. It always stays inside the picture. */
export function spot(
  { x, y }: Pick<Placed, "x" | "y">,
  width: number,
  height: number,
) {
  const keep = (value: number, size: number) =>
    Math.min(size - 60, Math.max(60, value * size));
  return { x: keep(x, width), y: keep(y, height) };
}
export type Options = {
  template: Template;
  date: Date;
  filter: Filter;
  border: Border;
  layout: (typeof layouts)[number];
  caption: string;
  stickers: Placed[];
  // Older drafts do not have these. A missing value means the template default.
  title?: string;
  subtitle?: string;
  paper?: string;
  ink?: string;
  font?: Font;
  corners?: Corners;
  captionColor?: string;
  captionPaper?: string;
};
export const captionColors = { text: "#531b20", paper: "#fff2da" };
type Themed = Pick<
  Options,
  "template" | "date" | "title" | "subtitle" | "paper" | "ink" | "corners"
>;

export function defaults(template: Exclude<Template, "Classic">) {
  const [paper, ink, title, subtitle] =
    template === "Theater Ticket"
      ? ["#f8ede2", "#98212d", "THEATER TICKET", "Admit One · Snapbooth Cinema"]
      : keepsakes[template];
  return { paper, ink, title, subtitle };
}

function look(
  options: Themed & { template: Exclude<Template, "Classic"> },
): Look {
  const base = defaults(options.template);
  return {
    paper: options.paper ?? base.paper,
    ink: options.ink ?? base.ink,
    title: options.title?.trim() || base.title,
    subtitle: options.subtitle?.trim() || base.subtitle,
    radius: corners[options.corners ?? "Square"],
  };
}

function theme(
  target: HTMLCanvasElement,
  photos: HTMLCanvasElement,
  count: number,
  options: Themed,
) {
  const { template, date } = options;
  if (template === "Classic") return;
  const style = look({ ...options, template });
  if (template === "Theater Ticket") ticket(target, photos, count, date, style);
  else drawKeepsake(target, photos, count, date, template, style);
}

function collage(
  photos: HTMLCanvasElement,
  count: number,
  options: Omit<Options, "caption" | "stickers">,
) {
  const { layout, template } = options;
  const row = layout === "Horizontal",
    instant = layout === "Polaroid";
  const cols = row ? count : 2;
  const cell = instant ? 1010 : 850;
  const body = cell * (row ? 1 : 2) + 80;
  const canvas = document.createElement("canvas");
  const decorated = template !== "Classic";
  // Leave space at the sides for the template pattern.
  const pad = decorated ? 40 : 0;
  const width = cols * 1120 + 80 + 2 * pad;
  const ticketStyle = template === "Theater Ticket";
  const head = decorated ? (ticketStyle ? 480 : 340) : 0;
  const tail = decorated ? (ticketStyle ? 560 : 192) : 0;
  canvas.width = width;
  canvas.height = head + body + tail;
  const c = canvas.getContext("2d")!;
  if (template === "Classic") {
    c.fillStyle = options.border;
    c.fillRect(0, 0, width, canvas.height);
  } else {
    const style = look({ ...options, template });
    if (template === "Theater Ticket")
      ticketPage(c, width, canvas.height, options.date, style);
    else keepsakePage(c, width, canvas.height, options.date, template, style);
  }
  const radius = corners[options.corners ?? "Square"];
  for (let i = 0; i < count; i++) {
    const center = !row && count === 3 && i === 2;
    const x = center ? width / 2 : pad + 600 + (i % cols) * 1120;
    const y = head + 40 + cell * (Math.floor(i / cols) + 0.5);
    c.save();
    c.translate(x, y);
    if (instant) {
      c.rotate(i % 2 ? 0.038 : -0.038);
      c.shadowColor = "#28130a55";
      c.shadowBlur = 22;
      c.shadowOffsetY = 10;
      c.fillStyle = "white";
      c.fillRect(-520, -462, 1040, 924);
      c.shadowColor = "transparent";
      photo(c, photos, i, -485, -427, 970, 728, radius);
      c.fillStyle = "#422822";
      c.textAlign = "center";
      c.font = "52px Lobster, cursive";
      c.fillText(`No. ${i + 1}`, 0, 404);
    } else photo(c, photos, i, -540, -405, 1080, 810, radius);
    c.restore();
  }
  return canvas;
}

/** Draws the photos and the template, without the caption and stickers. */
export function layer(
  shots: HTMLCanvasElement[],
  options: Omit<Options, "caption" | "stickers">,
) {
  const photos = document.createElement("canvas");
  // The other layouts and templates cut the corners when they copy a photo.
  const plain = options.layout === "Strip" && options.template === "Classic";
  const radius = plain ? corners[options.corners ?? "Square"] : 0;
  paint(photos, shots, options.border, options.filter, radius);
  let base = photos;
  if (options.layout !== "Strip") base = collage(photos, shots.length, options);
  else if (options.template !== "Classic") {
    base = document.createElement("canvas");
    theme(base, photos, shots.length, options);
  }
  if (base !== photos) photos.width = 0;
  return base;
}

export const captionHeight = 160;
export function decorate(
  target: HTMLCanvasElement,
  base: HTMLCanvasElement,
  options: Pick<
    Options,
    "caption" | "stickers" | "font" | "captionColor" | "captionPaper"
  >,
) {
  const caption = options.caption.trim();
  target.width = base.width;
  target.height = base.height + (caption ? captionHeight : 0);
  const c = target.getContext("2d")!;
  c.drawImage(base, 0, 0);
  c.textAlign = "center";
  if (caption) {
    c.fillStyle = options.captionPaper ?? captionColors.paper;
    c.fillRect(0, base.height, target.width, captionHeight);
    c.fillStyle = options.captionColor ?? captionColors.text;
    fit(
      c,
      caption,
      target.width / 2,
      base.height + 101,
      68,
      fonts[options.font ?? "Lobster"],
      target.width - 110,
    );
  }
  const inks = {
    Hearts: "#e6375a",
    Flowers: "#ba548f",
    Stars: "#f7ac12",
    Sparkles: "#42a899",
  };
  for (const sticker of options.stickers) {
    const { name, scale, angle } = sticker;
    const { x, y } = spot(sticker, target.width, target.height);
    c.save();
    c.translate(x, y);
    c.rotate((angle * Math.PI) / 180);
    c.scale(scale, scale);
    c.font = "138px serif";
    c.lineWidth = 15;
    c.lineJoin = "round";
    c.strokeStyle = "#fff";
    if (sticker.picture) {
      const { picture } = sticker;
      const fit = stickerSize / Math.max(picture.width, picture.height);
      const [w, h] = [picture.width * fit, picture.height * fit];
      c.imageSmoothingQuality = "high";
      c.drawImage(picture, -w / 2, -h / 2, w, h);
    } else if (name in emojis) {
      c.font = "118px sans-serif";
      c.fillStyle = "#000";
      c.textBaseline = "middle";
      c.fillText(emojis[name as keyof typeof emojis], 0, 6);
    } else if (name in stickers) {
      const shape = name as keyof typeof stickers;
      c.strokeText(stickers[shape], 0, 48);
      c.fillStyle = inks[shape];
      c.fillText(stickers[shape], 0, 48);
    }
    c.restore();
  }
}

export function compose(
  target: HTMLCanvasElement,
  shots: HTMLCanvasElement[],
  options: Options,
) {
  const base = layer(shots, options);
  decorate(target, base, options);
  base.width = 0;
}

export function previews(shots: HTMLCanvasElement[], date: Date) {
  const full = document.createElement("canvas"),
    thumb = document.createElement("canvas");
  thumb.width = 84;
  thumb.height = 148;
  const photos = document.createElement("canvas");
  paint(photos, shots.slice(0, 2), "#ffffff", "Original");
  const result = templates.map((template) => {
    theme(full, photos, 2, { template, date });
    const source = template === "Classic" ? photos : full;
    thumb
      .getContext("2d")!
      .drawImage(source, 0, 0, source.width, source.height, 0, 0, 84, 148);
    return thumb.toDataURL("image/jpeg", 0.88);
  });
  full.width = 0;
  photos.width = 0;
  return result;
}
