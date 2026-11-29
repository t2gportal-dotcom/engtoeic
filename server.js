/* BT TOEIC — Zero-dependency Static Server + Unified JSON File Database API (data/*.json) */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const MAX_BODY_BYTES = 8 * 1024 * 1024; // 8MB safety cap

const ALLOWED_DBS = {
  videos: {
    file: "videos.json",
    defaultData: () => ({
      version: 1,
      updatedAt: new Date().toISOString(),
      categories: [
        { id: "speaking", name: "Speaking", description: "Luyện nói, phản xạ và phát âm tiếng Anh", color: "#4f46e5" },
        { id: "listening", name: "Listening", description: "Luyện nghe chủ động, podcast và hội thoại", color: "#10b981" },
        { id: "shadowing", name: "Shadowing", description: "Nghe và nhại theo ngữ điệu người bản xứ", color: "#f59e0b" },
        { id: "daily-english", name: "Giao tiếp thực tế", description: "Tình huống giao tiếp công sở và đời sống hằng ngày", color: "#0ea5e9" }
      ],
      videos: []
    })
  },
  phrasebook: {
    file: "phrasebook.json",
    defaultData: () => ({
      version: 1,
      updatedAt: new Date().toISOString(),
      categories: [],
      phrases: []
    })
  },
  "speaking-custom": {
    file: "speaking-custom.json",
    defaultData: () => ({
      version: 1,
      updatedAt: new Date().toISOString(),
      customCategories: [],
      customPrompts: [],
      history: []
    })
  },
  "daily-routine": {
    file: "daily-routine.json",
    defaultData: () => ({
      version: 1,
      updatedAt: new Date().toISOString(),
      targetMinutes: 20,
      currentSwTopicIndex: 0,
      completedDates: [],
      dailyChecks: {},
      customTasks: [],
      starredWords: []
    })
  }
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

function getDbFilePath(dbName) {
  const entry = ALLOWED_DBS[dbName];
  if (!entry) return null;
  return path.join(DATA_DIR, entry.file);
}

function ensureDbFile(dbName) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const filePath = getDbFilePath(dbName);
  if (!filePath) return null;
  if (!fs.existsSync(filePath)) {
    const initial = ALLOWED_DBS[dbName].defaultData();
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2) + "\n", "utf8");
  }
  return filePath;
}

function readDb(dbName) {
  const filePath = ensureDbFile(dbName);
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw);
}

function writeDb(dbName, payload) {
  const filePath = ensureDbFile(dbName);
  const toSave = {
    ...(payload && typeof payload === "object" ? payload : {}),
    version: Number(payload && payload.version) || 1,
    updatedAt: new Date().toISOString()
  };
  const tmpPath = filePath + ".tmp";
  fs.writeFileSync(tmpPath, JSON.stringify(toSave, null, 2) + "\n", "utf8");
  fs.renameSync(tmpPath, filePath);
  return toSave;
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

async function handleDbRequest(dbName, req, res) {
  if (!ALLOWED_DBS[dbName]) {
    return sendJson(res, 404, { ok: false, error: "JSON database not found" });
  }

  if (req.method === "GET") {
    try {
      const db = readDb(dbName);
      return sendJson(res, 200, db);
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: `Không đọc được data/${dbName}.json: ${err.message}` });
    }
  }

  if (req.method === "PUT" || req.method === "POST") {
    try {
      const rawBody = await readRequestBody(req);
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return sendJson(res, 400, { ok: false, error: "Payload JSON phải là object hợp lệ." });
      }
      const saved = writeDb(dbName, parsed);
      return sendJson(res, 200, { ok: true, data: saved });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: `Không lưu được data/${dbName}.json: ${err.message}` });
    }
  }

  return sendJson(res, 405, { ok: false, error: "Method Not Allowed" });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || `${HOST}:${PORT}`}`);
  const pathname = url.pathname;

  if (pathname === "/api/health" && req.method === "GET") {
    return sendJson(res, 200, {
      ok: true,
      storage: "json-file",
      databases: Object.keys(ALLOWED_DBS)
    });
  }

  if (pathname === "/api/videos") {
    return handleDbRequest("videos", req, res);
  }

  const dbMatch = /^\/api\/db\/([a-z0-9-]+)$/.exec(pathname);
  if (dbMatch) {
    return handleDbRequest(dbMatch[1], req, res);
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  serveStaticFile(pathname, res);
});

Object.keys(ALLOWED_DBS).forEach((name) => ensureDbFile(name));

server.listen(PORT, HOST, () => {
  console.log(`BT TOEIC server dang chay tai: http://${HOST}:${PORT}`);
  console.log(`Mo trinh duyet: http://${HOST}:${PORT}/index.html`);
  console.log(`Luu truc tiep JSON vao thu muc: ${DATA_DIR}`);
});
