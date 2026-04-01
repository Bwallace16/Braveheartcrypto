import { serve, file, write } from "bun";
import { join } from "path";
import { searchByUrl, searchByFile } from "./api/search.ts";

const PUBLIC_DIR = join(import.meta.dir, "../public");
const UPLOAD_DIR = join(import.meta.dir, "../uploads");

// Ensure upload dir exists
await Bun.write(join(UPLOAD_DIR, ".gitkeep"), "").catch(() => {});

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function mimeFor(path: string): string {
  const ext = path.slice(path.lastIndexOf("."));
  return MIME[ext] ?? "application/octet-stream";
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function notFound(): Response {
  return new Response("Not Found", { status: 404 });
}

serve({
  port: 3000,

  async fetch(req) {
    const url = new URL(req.url);
    const { pathname } = url;

    // --- API routes ---
    if (pathname === "/api/search/url" && req.method === "POST") {
      try {
        const body = await req.json() as { url: string };
        if (!body.url) return json({ error: "Missing url" }, 400);
        const results = await searchByUrl(body.url);
        return json(results);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        return json({ error: msg }, 500);
      }
    }

    if (pathname === "/api/search/file" && req.method === "POST") {
      try {
        const formData = await req.formData();
        const imageFile = formData.get("image") as File | null;
        if (!imageFile) return json({ error: "No image provided" }, 400);

        const arrayBuffer = await imageFile.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const ext = imageFile.name.split(".").pop() ?? "jpg";
        const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const uploadPath = join(UPLOAD_DIR, filename);
        await write(uploadPath, buffer);

        const results = await searchByFile(buffer, imageFile.type, filename);
        return json(results);
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        return json({ error: msg }, 500);
      }
    }

    // Serve uploaded images for provider access
    if (pathname.startsWith("/uploads/")) {
      const filename = pathname.slice("/uploads/".length);
      const filePath = join(UPLOAD_DIR, filename);
      const f = file(filePath);
      if (await f.exists()) {
        return new Response(f, { headers: { "Content-Type": mimeFor(filePath) } });
      }
      return notFound();
    }

    // --- Static files ---
    if (pathname === "/" || pathname === "/index.html") {
      const f = file(join(PUBLIC_DIR, "index.html"));
      return new Response(f, { headers: { "Content-Type": "text/html" } });
    }

    const staticPath = join(PUBLIC_DIR, pathname);
    const staticFile = file(staticPath);
    if (await staticFile.exists()) {
      return new Response(staticFile, {
        headers: { "Content-Type": mimeFor(pathname) },
      });
    }

    return notFound();
  },

  error(err) {
    console.error(err);
    return new Response("Internal Server Error", { status: 500 });
  },
});

console.log("🔍 Reverse Image Search running at http://localhost:3000");
