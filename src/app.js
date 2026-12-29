// ====== app.js ======
import express from "express";
import cors from "cors";

import routes from "./routes/index-route.js";
import { verifyInternalKey } from "./middlewares/apikey-middleware.js";
import { errorHandler } from "./middlewares/error-middleware.js";
import { loggerSetup } from "./logger-setup.js";
import { AppError } from "./errors.js";
import packageJson from "../package.json";

export const BACKEND_VERSION = packageJson.version;

import "./utils/version-check.js";

const app = express(); 


// CORS OPTIONS OTOMATIS
const corsOrigins =
  process.env.CORS_ORIGIN?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean) || [];

const corsOptions = {
  origin: (origin, callback) => {
    if (corsOrigins.length === 0) {
      return callback(null, true);
    }
    if (!origin) {
      return callback(null, true);
    }
    if (corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Origin domain ini tidak diizinkan oleh CORS."));
  },
};

loggerSetup(app);
app.use(cors(corsOptions));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ======= routing buat root ======
app.get("/", (req, res) => {
  res.status(200).json({
    status: "sukses",
    message: "backend sudah berhasil berjalan dengan mode " + process.env.NODE_ENV,
    version: `${BACKEND_VERSION}`
  });
});

app.use("/api", verifyInternalKey, routes);

// ini app js
app.use((req, res, next) => {
  next(new AppError("ROUTE_TIDAK_DITEMUKAN", "Rute tidak ditemukan."));
});
app.use(errorHandler);

export default app;
