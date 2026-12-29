import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { inisialisasiCronJob } from "./services/cron-service.js";
import packageJson from "../package.json";

export const BACKEND_VERSION = packageJson.version;
const PORT = process.env.PORT || 3000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "semua domain diizinkan";

await connectDatabase();

app.listen(PORT, () => {
  console.log(
    `server berjalan di Port: ${PORT}\nmode: ${process.env.NODE_ENV || "development"}\ndi versi: ${BACKEND_VERSION}\nstatus cors: ${CORS_ORIGIN}`, // mode dev jadi default kalau gak diisi
  );
  inisialisasiCronJob();
});
