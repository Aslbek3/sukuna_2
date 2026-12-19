// Saytni bitta buyruq bilan lokal ishga tushiradi: npm run local
// PostgreSQL o'rnatish shart emas: papka ichida o'z bazasi (.local-db) ishga tushadi.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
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
};

function readEnvFile() {
  try {
    return Object.fromEntries(
      readFileSync(join(root, ".env"), "utf8")
        .split(/\r?\n/)
        .filter((l) => l.includes("=") && !l.startsWith("#"))
        .map((l) => {
          const i = l.indexOf("=");
          return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
        }),
    );
  } catch {
    return {};
  }
}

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
  run("Namuna do'konlar va telefonlar", join(root, "node_modules", "tsx", "dist", "cli.mjs"), ["prisma/seed.ts"]);
  writeFileSync(seededMarker, "ok");
}

const dev = process.env.LOCAL_DEV === "1"; // LOCAL_DEV=1 npm run local: tez ishlab chiqish rejimi
if (!dev && !existsSync(join(root, ".next", "BUILD_ID"))) run("Sayt yig'ilmoqda (bir marta, 1-2 daqiqa)", next, ["build"]);

console.log(`\nSayt tayyor: http://localhost:${PORT}`);
const server = spawn(process.execPath, [next, dev ? "dev" : "start", "-p", PORT], { stdio: "inherit", env, cwd: root });
server.on("exit", (code) => shutdown(code ?? 0));
