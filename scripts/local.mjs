// Saytni bitta buyruq bilan lokal ishga tushiradi: npm run local
// PostgreSQL o'rnatish shart emas: papka ichida o'z bazasi (.local-db) ishga tushadi.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);

const PORT = process.env.PORT || "3000";
const DB_PORT = Number(process.env.LOCAL_DB_PORT || 5433);
const DB_DIR = process.env.LOCAL_DB_DIR || join(root, ".local-db");
const DB_NAME = "phonebazaar";
const DATABASE_URL = `postgresql://postgres:postgres@localhost:${DB_PORT}/${DB_NAME}`;

const env = {
  ...process.env,
  DATABASE_URL,
  // Lokal rejimda Mini App oddiy brauzerda ham ochiladi (eski .env da bu qiymat bo'lmasligi mumkin)
  NEXT_PUBLIC_ALLOW_BROWSER: "true",
};

// Yagona .env: lokal sinov qiymatlari (bor bo'lsa, tegmaymiz)
if (!existsSync(join(root, ".env"))) {
  writeFileSync(
    join(root, ".env"),
    [
      `DATABASE_URL="${DATABASE_URL}"`,
      `REVALIDATE_SECRET="${randomBytes(24).toString("hex")}"`,
      `NEXT_PUBLIC_ALLOW_BROWSER="true"`,
      "",
    ].join("\n"),
  );
}

function run(label, script, args) {
  console.log(`\n> ${label}`);
  const r = spawnSync(process.execPath, [script, ...args], { stdio: "inherit", env, cwd: root });
  if (r.status !== 0) {
    console.error(`${label}: xato (kod ${r.status})`);
    process.exit(r.status ?? 1);
  }
}

const pg = new EmbeddedPostgres({
  databaseDir: DB_DIR,
  user: "postgres",
  password: "postgres",
  port: DB_PORT,
  persistent: true,
  onLog: () => {},
  onError: (e) => process.env.DEBUG && console.error(String(e)),
});

const fresh = !existsSync(join(DB_DIR, "PG_VERSION"));
if (fresh) await pg.initialise();
console.log("> Baza ishga tushmoqda…");
await pg.start();
try {
  await pg.createDatabase(DB_NAME);
} catch {
  /* baza allaqachon bor */
}

let stopping = false;
async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  try {
    await pg.stop();
  } catch {}
  process.exit(code);
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

const prisma = join(root, "node_modules", "prisma", "build", "index.js");
const next = join(root, "node_modules", "next", "dist", "bin", "next");
run("Baza jadvallari", prisma, ["migrate", "deploy"]);
run("Prisma klienti", prisma, ["generate"]);

const seededMarker = join(DB_DIR, ".seeded");
if (!existsSync(seededMarker)) {
  run("Namuna sotuvchilar va telefonlar", join(root, "node_modules", "tsx", "dist", "cli.mjs"), ["prisma/seed.ts"]);
  writeFileSync(seededMarker, "ok");
}

const dev = process.env.LOCAL_DEV === "1"; // LOCAL_DEV=1 npm run local: tez ishlab chiqish rejimi
// Kod yoki sozlama o'zgargan bo'lsa qayta yig'amiz: belgi faylida yig'ilgan manbalarning xeshi turadi
function sourceHash() {
  const hash = createHash("sha256");
  const add = (path) => {
    if (!existsSync(path)) return;
    if (statSync(path).isDirectory()) {
      for (const name of readdirSync(path).sort()) add(join(path, name));
    } else {
      hash.update(path).update(readFileSync(path));
    }
  };
  ["src", "public", "prisma/schema.prisma", "next.config.ts", "tsconfig.json", "package-lock.json", ".env"].forEach((p) =>
    add(join(root, p)),
  );
  for (const key of Object.keys(env).filter((k) => k.startsWith("NEXT_PUBLIC_")).sort()) hash.update(`${key}=${env[key]}`);
  return hash.digest("hex");
}

const buildMarker = join(root, ".next", "local-build-hash");
const wanted = dev ? "" : sourceHash();
if (!dev && (!existsSync(buildMarker) || readFileSync(buildMarker, "utf8") !== wanted)) {
  rmSync(join(root, ".next"), { recursive: true, force: true });
  run("Sayt yig'ilmoqda (1-2 daqiqa)", next, ["build"]);
  writeFileSync(buildMarker, wanted);
}

console.log(`\nSayt tayyor: http://localhost:${PORT}`);
const server = spawn(process.execPath, [next, dev ? "dev" : "start", "-p", PORT], { stdio: "inherit", env, cwd: root });
server.on("exit", (code) => shutdown(code ?? 0));
