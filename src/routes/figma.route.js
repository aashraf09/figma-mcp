import { Router } from "express";
import {
  getFile,
  getFrames,
  getScreens,
} from "../controllers/figma.controller.js";

const router = Router();

router.post("/file", getFile);
router.post("/frames", getFrames);
router.post("/screens", getScreens);

export default router;
