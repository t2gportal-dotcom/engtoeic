/* BT TOEIC — Zero-dependency static server + JSON File Database API (data/videos.json) */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const VIDEOS_DB_PATH = path.join(DATA_DIR, "videos.json");
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5MB safety cap

const DEFAULT_DB = {
  version: 1,
  updatedAt: new Date().toISOString(),
  categories: [
    {
      id: "speaking",
      name: "Speaking",
      description: "Luyện nói, phản xạ và phát âm tiếng Anh",
      color: "#4f46e5"
    },
    {
      id: "listening",
      name: "Listening",
      description: "Luyện nghe chủ động, podcast và hội thoại",
      color: "#10b981"
    },
    {
      id: "shadowing",
      name: "Shadowing",
      description: "Nghe và nhại theo ngữ điệu người bản xứ",
      color: "#f59e0b"
    },
    {
      id: "daily-english",
      name: "Giao tiếp thực tế",
      description: "Tình huống giao tiếp công sở và đời sống hằng ngày",
      color: "#0ea5e9"
    }
  ],
  videos: []
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};

function ensureDbFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(VIDEOS_DB_PATH)) {
    fs.writeFileSync(VIDEOS_DB_PATH, JSON.stringify(DEFAULT_DB, null, 2) + "\n", "utf8");
  }
}

function readDb() {
  ensureDbFile();
  const raw = fs.readFileSync(VIDEOS_DB_PATH, "utf8");
  const parsed = JSON.parse(raw);
  return {
    version: Number(parsed.version) || 1,
    updatedAt: parsed.updatedAt || new Date().toISOString(),
    categories: Array.isArray(parsed.categories) ? parsed.categories : DEFAULT_DB.categories,
    videos: Array.isArray(parsed.videos) ? parsed.videos : []
  };
}

function writeDb(payload) {
  ensureDbFile();
  const normalized = {
    version: 1,
    updatedAt: new Date().toISOString(),
    categories: Array.isArray(payload.categories) ? payload.categories : [],
    videos: Array.isArray(payload.videos) ? payload.videos : []
  };
  const tmpPath = VIDEOS_DB_PATH + ".tmp";
  fs.writeFileSync(tmpPath, JSON.stringify(normalized, null, 2) + "\n", "utf8");
  fs.renameSync(tmpPath, VIDEOS_DB_PATH);
  return normalized;
}

function sendJson(res, statusCode, body) {
  const data = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Content-Length": Buffer.byteLength(data)
  });
  res.end(data);
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function serveStaticFile(reqPath, res) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(reqPath);
  } catch (_) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const fullPath = path.resolve(ROOT_DIR, relativePath);

  if (!fullPath.startsWith(ROOT_DIR + path.sep) && fullPath !== ROOT_DIR) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  // Block hidden dotfiles like .git
  const segments = relativePath.split(/[\\/]/);
  if (segments.some((seg) => seg.startsWith("."))) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const headers = { "Content-Type": contentType };

    if (ext === ".json" || ext === ".html") {
      headers["Cache-Control"] = "no-store";
    }

    res.writeHead(200, headers);
    fs.createReadStream(fullPath).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `${HOST}:${PORT}`}`);
  const pathname = url.pathname;

  if (pathname === "/api/health" && req.method === "GET") {
    return sendJson(res, 200, { ok: true, storage: "json-file", file: "data/videos.json" });
  }

  if (pathname === "/api/videos") {
    if (req.method === "GET") {
      try {
        const db = readDb();
        return sendJson(res, 200, db);
      } catch (err) {
        return sendJson(res, 500, { ok: false, error: "Không đọc được data/videos.json: " + err.message });
      }
    }

    if (req.method === "PUT" || req.method === "POST") {
      try {
        const rawBody = await readRequestBody(req);
        const parsed = JSON.parse(rawBody);
        if (!parsed || !Array.isArray(parsed.categories) || !Array.isArray(parsed.videos)) {
          return sendJson(res, 400, {
            ok: false,
            error: "Dữ liệu không hợp lệ: cần có mảng categories và videos."
          });
        }
        const saved = writeDb(parsed);
        return sendJson(res, 200, { ok: true, data: saved });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: "Không lưu được data/videos.json: " + err.message });
      }
    }

    return sendJson(res, 405, { ok: false, error: "Method Not Allowed" });
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  serveStaticFile(pathname, res);
});

ensureDbFile();

server.listen(PORT, HOST, () => {
  console.log(`BT TOEIC server dang chay tai: http://${HOST}:${PORT}`);
  console.log(`Trang Video Speaking & Listening: http://${HOST}:${PORT}/videos.html`);
  console.log(`File JSON database: ${VIDEOS_DB_PATH}`);
});
