import { z } from "zod";
import * as figmaService from "../services/figma.service.js";

const bodySchema = z.object({
  fileId: z.string().trim().min(1, "fileId is required"),
});

const parseFileId = (body) => bodySchema.parse(body).fileId;

export const getFile = async (req, res, next) => {
  try {
    const fileId = parseFileId(req.body);
    const data = await figmaService.fetchFile(fileId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getFrames = async (req, res, next) => {
  try {
    const fileId = parseFileId(req.body);
    const data = await figmaService.listScreens(fileId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export const getScreens = async (req, res, next) => {
  try {
    const fileId = parseFileId(req.body);
    const data = await figmaService.buildResponsiveScreens(fileId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
