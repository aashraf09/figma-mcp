import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import figmaRoutes from "./routes/figma.route.js";
import {
  errorHandler,
  notFoundHandler,
} from "./middlewares/error.middleware.js";

const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.get("/health", (req, res) => {
  res.json({ success: true, status: "ok" });
});

app.use("/api/figma", figmaRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
