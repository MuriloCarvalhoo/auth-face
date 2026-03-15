import app from "./app";
import { spawn } from "child_process";
import path from "path";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

function startFaceService() {
  const faceServicePort = process.env.FACE_SERVICE_PORT || "5001";
  const scriptPath = path.join(process.cwd(), "artifacts/face-service/main.py");

  console.log(`[face-service] Starting Python face embedding service on port ${faceServicePort}...`);

  const proc = spawn("python3", [scriptPath], {
    env: {
      ...process.env,
      FACE_SERVICE_PORT: faceServicePort,
    },
    stdio: "inherit",
  });

  proc.on("error", (err) => {
    console.error(`[face-service] Failed to start: ${err.message}`);
    console.warn("[face-service] Facial authentication may not work without the face service.");
  });

  proc.on("exit", (code, signal) => {
    if (code !== null && code !== 0) {
      console.warn(`[face-service] Exited with code ${code}, signal ${signal}. Restarting in 5s...`);
      setTimeout(startFaceService, 5000);
    }
  });

  return proc;
}

if (process.env.NODE_ENV === "production") {
  startFaceService();
}

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
