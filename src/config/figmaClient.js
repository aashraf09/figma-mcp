import axios from "axios";
import { env } from "./env.js";

export const figmaClient = axios.create({
  baseURL: "https://api.figma.com/v1",
  timeout: env.FIGMA_REQUEST_TIMEOUT_MS,
  headers: {
    "X-Figma-Token": env.FIGMA_TOKEN,
    Accept: "application/json",
  },
});
