import { env } from "../config/env.js";

const DEVICE_SUFFIX_REGEX = /\s*[\(\[\-:]?\s*(desktop|mobile)\s*[\)\]]?\s*$/i;

const simplifyColor = (color) => {
  if (!color) return null;
  return {
    r: color.r ?? null,
    g: color.g ?? null,
    b: color.b ?? null,
    a: color.a ?? 1,
  };
};

const simplifyPaint = (paint) => {
  if (!paint) return null;
  return {
    type: paint.type ?? null,
    visible: paint.visible ?? true,
    opacity: paint.opacity ?? null,
    blendMode: paint.blendMode ?? null,
    color: simplifyColor(paint.color),
    imageRef: paint.imageRef ?? null,
  };
};

const simplifyEffect = (effect) => {
  if (!effect) return null;
  return {
    type: effect.type ?? null,
    visible: effect.visible ?? true,
    radius: effect.radius ?? null,
    color: simplifyColor(effect.color),
    offset: effect.offset
      ? { x: effect.offset.x ?? null, y: effect.offset.y ?? null }
      : null,
    spread: effect.spread ?? null,
    blendMode: effect.blendMode ?? null,
  };
};

const pickTextStyle = (style = {}) => ({
  fontFamily: style.fontFamily ?? null,
  fontWeight: style.fontWeight ?? null,
  fontSize: style.fontSize ?? null,
  lineHeightPx: style.lineHeightPx ?? null,
  letterSpacing: style.letterSpacing ?? null,
  textAlignHorizontal: style.textAlignHorizontal ?? null,
});

export const detectDeviceFromName = (name = "") => {
  const normalized = String(name).toLowerCase();
  if (/\bdesktop\b/.test(normalized)) return "desktop";
  if (/\bmobile\b/.test(normalized)) return "mobile";
  return null;
};

export const baseScreenName = (name = "") => {
  return (
    String(name).replace(DEVICE_SUFFIX_REGEX, "").trim() || String(name).trim()
  );
};

export const inferDeviceByWidth = (
  width,
  threshold = env.FIGMA_MOBILE_WIDTH_THRESHOLD,
) => {
  if (typeof width !== "number") return "desktop";
  return width < threshold ? "mobile" : "desktop";
};

export const extractFrames = (document) => {
  const frames = [];
  const traverse = (node, path = []) => {
    if (!node || typeof node !== "object") return;

    const nextPath = node.name ? [...path, node.name] : path;

    if (node.type === "FRAME") {
      frames.push({
        id: node.id,
        name: node.name ?? node.id,
        width: node.absoluteBoundingBox?.width ?? null,
        height: node.absoluteBoundingBox?.height ?? null,
        path: nextPath.join(" / "),
        order: frames.length,
      });
    }

    if (Array.isArray(node.children)) {
      node.children.forEach((child) => traverse(child, nextPath));
    }
  };

  traverse(document);
  return frames;
};

export const groupScreens = (frames) => {
  const grouped = new Map();

  frames.forEach((frame, index) => {
    const name = frame.name ?? frame.id;
    const deviceFromName = detectDeviceFromName(name);
    const device = deviceFromName ?? inferDeviceByWidth(frame.width);
    const screenName = baseScreenName(name);

    if (!grouped.has(screenName)) {
      grouped.set(screenName, {
        name: screenName,
        order: index,
        desktop: null,
        mobile: null,
        screens: [],
      });
    }

    const bucket = grouped.get(screenName);
    const screenMeta = { ...frame, device };

    bucket.screens.push(screenMeta);

    if (device === "mobile") {
      if (!bucket.mobile) bucket.mobile = screenMeta;
    } else if (!bucket.desktop) {
      bucket.desktop = screenMeta;
    }
  });

  return [...grouped.values()]
    .sort((a, b) => a.order - b.order)
    .map(({ order, ...rest }) => rest);
};

export const normalizeNode = (node) => {
  if (!node || typeof node !== "object") return null;

  return {
    id: node.id ?? null,
    name: node.name ?? null,
    type: node.type ?? null,
    visible: node.visible ?? true,
    absoluteBoundingBox: node.absoluteBoundingBox
      ? {
          x: node.absoluteBoundingBox.x ?? null,
          y: node.absoluteBoundingBox.y ?? null,
          width: node.absoluteBoundingBox.width ?? null,
          height: node.absoluteBoundingBox.height ?? null,
        }
      : null,
    layout: {
      x: node.x ?? null,
      y: node.y ?? null,
      rotation: node.rotation ?? null,
      layoutMode: node.layoutMode ?? null,
      padding: {
        left: node.paddingLeft ?? null,
        right: node.paddingRight ?? null,
        top: node.paddingTop ?? null,
        bottom: node.paddingBottom ?? null,
      },
    },
    appearance: {
      cornerRadius: node.cornerRadius ?? null,
      fills: Array.isArray(node.fills)
        ? node.fills.map(simplifyPaint).filter(Boolean)
        : [],
      strokes: Array.isArray(node.strokes)
        ? node.strokes.map(simplifyPaint).filter(Boolean)
        : [],
      effects: Array.isArray(node.effects)
        ? node.effects.map(simplifyEffect).filter(Boolean)
        : [],
    },
    text:
      node.type === "TEXT"
        ? {
            characters: node.characters ?? "",
            style: pickTextStyle(node.style),
          }
        : null,
    children: Array.isArray(node.children)
      ? node.children.map(normalizeNode).filter(Boolean)
      : [],
  };
};
