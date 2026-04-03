import { env } from "../config/env.js";
import { figmaClient } from "../config/figmaClient.js";
import { AppError } from "../utils/appError.js";
import { chunkArray } from "../utils/chunkArray.js";
import { sleep } from "../utils/sleep.js";
import {
  extractFrames,
  groupScreens,
  normalizeNode,
} from "../utils/figmaUtils.js";

const fileCache = new Map();
const batchCache = new Map();

const isFresh = (entry) =>
  entry && Date.now() - entry.cachedAt < env.FIGMA_CACHE_TTL_MS;

const setCache = (cache, key, value) =>
  cache.set(key, { value, cachedAt: Date.now() });
const getCache = (cache, key) => {
  const entry = cache.get(key);
  if (!isFresh(entry)) {
    cache.delete(key);
    return null;
  }
  return entry.value;
};

const mapAxiosErrorToAppError = (error, fallbackMessage) => {
  const status = error?.response?.status;
  if ([401, 403].includes(status))
    return new AppError("Invalid Figma token or no access", status);
  if (status === 404) return new AppError("Figma file or node not found", 404);
  if (status === 429) return new AppError("Figma rate limit reached", 429);
  if (status >= 500) return new AppError("Figma API unavailable", 502);
  return new AppError(fallbackMessage, 500);
};

const requestWithRetry = async (operation, label = "Figma request") => {
  let lastError;
  for (let attempt = 1; attempt <= env.FIGMA_RETRY_ATTEMPTS; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const status = error?.response?.status;
      const retryable =
        status === 429 ||
        status >= 500 ||
        ["ECONNABORTED", "ETIMEDOUT"].includes(error?.code);

      if (!retryable || attempt === env.FIGMA_RETRY_ATTEMPTS) {
        throw mapAxiosErrorToAppError(error, `${label} failed`);
      }

      const delay =
        env.FIGMA_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1) +
        Math.floor(Math.random() * 250);
      await sleep(delay);
    }
  }
  throw mapAxiosErrorToAppError(lastError, `${label} failed`);
};

export const fetchFile = async (fileId) => {
  const key = `file:${fileId}`;
  const cached = getCache(fileCache, key);
  if (cached) return cached;

  const response = await requestWithRetry(
    () => figmaClient.get(`/files/${encodeURIComponent(fileId)}`),
    "Fetch Figma file",
  );

  setCache(fileCache, key, response.data);
  return response.data;
};

export const listScreens = async (fileId) => {
  const file = await fetchFile(fileId);
  const frames = extractFrames(file.document);
  return groupScreens(frames);
};

export const fetchNodesBatch = async (fileId, nodeIds) => {
  const uniqueIds = [...new Set((nodeIds || []).map(String).filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();

  const cacheKey = `nodes:${fileId}:${uniqueIds.sort().join(",")}`;
  const cached = getCache(batchCache, cacheKey);
  if (cached) return cached;

  const chunks = chunkArray(uniqueIds, env.FIGMA_BATCH_SIZE);
  const result = new Map();

  for (const chunk of chunks) {
    const response = await requestWithRetry(
      () =>
        figmaClient.get(`/files/${encodeURIComponent(fileId)}/nodes`, {
          params: { ids: chunk.join(",") },
        }),
      `Fetch nodes batch (${chunk.length})`,
    );

    const nodes = response?.data?.nodes ?? {};
    chunk.forEach((id) => {
      const doc = nodes[id]?.document ?? null;
      if (doc) result.set(id, doc);
    });

    if (env.FIGMA_CHUNK_PAUSE_MS > 0) await sleep(env.FIGMA_CHUNK_PAUSE_MS);
  }

  setCache(batchCache, cacheKey, result);
  return result;
};

export const buildResponsiveScreens = async (fileId) => {
  const screens = await listScreens(fileId);

  const targetNodeIds = screens.flatMap((s) =>
    [s.desktop?.id, s.mobile?.id].filter(Boolean),
  );

  const nodesMap = await fetchNodesBatch(fileId, targetNodeIds);

  return screens
    .map((screen) => {
      const desktopDoc = screen.desktop
        ? nodesMap.get(screen.desktop.id)
        : null;
      const mobileDoc = screen.mobile ? nodesMap.get(screen.mobile.id) : null;

      const desktop = desktopDoc ? normalizeNode(desktopDoc) : null;
      const mobile = mobileDoc ? normalizeNode(mobileDoc) : null;

      return {
        name: screen.name,
        responsiveStrategy:
          desktop && mobile
            ? "paired"
            : desktop
              ? "desktop-only"
              : "mobile-only",
        desktop,
        mobile,
        screens: screen.screens,
      };
    })
    .filter((item) => item.desktop || item.mobile);
};
