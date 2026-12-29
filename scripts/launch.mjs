import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createConnection } from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 3000);
const url = `http://localhost:${port}`;
let server;
let stopping = false;

function runNpm(args) {
  return new Promise((resolvePromise, reject) => {
    // These arguments are fixed commands, never input supplied by the user.
    const child =
      process.platform === "win32"
        ? spawn(
            process.env.ComSpec || "cmd.exe",
            ["/d", "/s", "/c", "npm.cmd " + args.join(" ")],
            { cwd: root, stdio: "inherit" },
          )
        : spawn("npm", args, { cwd: root, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0
        ? resolvePromise()
        : reject(
            new Error(
              "La preparation a echoue. Consultez le message ci-dessus puis relancez le fichier.",
            ),
          ),
    );
  });
}
function listening() {
  return new Promise((done) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    const finish = (value) => {
      socket.destroy();
      done(value);
    };
    socket.setTimeout(1500);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(true));
  });
}
async function ready() {
  try {
    const response = await fetch(url + "/api/auth/status", {
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return false;
    const data = await response.json();
    return (
      typeof data.setup === "boolean" &&
      Array.isArray(data.people) &&
      typeof data.providers === "object"
    );
  } catch {
    return false;
  }
}
function openBrowser() {
  console.log("\nHugorganize est disponible : " + url);
  if (process.platform !== "win32") return;
  // The URL contains only a fixed localhost origin and a validated numeric port.
  const child = spawn(
    process.env.ComSpec || "cmd.exe",
    ["/d", "/s", "/c", `start "" "${url}"`],
    { stdio: "ignore", windowsHide: true },
  );
  child.on("error", () =>
    console.log("Ouvrez cette adresse dans votre navigateur : " + url),
  );
  child.unref();
}
async function launch() {
  if (Number(process.versions.node.split(".")[0]) < 24)
    throw new Error(
      "Installez Node.js 24 LTS ou une version plus recente depuis https://nodejs.org puis relancez ce fichier.",
    );
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Le port configure est invalide.");
  if (await listening()) {
    if (!(await ready()))
      throw new Error(
        `Le port ${port} est utilise par une autre application. Fermez-la ou configurez un autre PORT.`,
      );
    console.log(
      "Hugorganize est deja en cours d'execution. Mise a jour de l'interface...",
    );
    await runNpm(["run", "build"]);
    console.log(
      "Pour appliquer aussi une mise a jour du serveur, arretez la fenetre d'origine avec Ctrl + C puis relancez.",
    );
    openBrowser();
    return;
  }
  const lock = await readFile(resolve(root, "package-lock.json"));
  const fingerprint =
    `${process.platform}/${process.arch}/${process.versions.node.split(".")[0]}/` +
    createHash("sha256").update(lock).digest("hex");
  const marker = resolve(root, "node_modules/.hugorganize-launcher");
  const previous = await readFile(marker, "utf8").catch(() => "");
  if (previous !== fingerprint) {
    console.log(
      "Premiere preparation : installation des dependances. Une connexion Internet est necessaire.",
    );
    await runNpm(["ci", "--no-audit", "--no-fund"]);
    await writeFile(marker, fingerprint);
  }
  console.log("Preparation de l'interface...");
  await runNpm(["run", "build"]);
  console.log(
    "\nDemarrage de Hugorganize. Gardez cette fenetre ouverte.\nPour arreter l'application : Ctrl + C dans cette fenetre.",
  );
  server = spawn(
    process.execPath,
    ["--env-file-if-exists=.env", "server.mjs", "--production"],
    {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, PORT: String(port), APP_URL: url },
    },
  );
  const exited = new Promise((done) => {
    server.once("error", (error) => done({ error }));
    server.once("exit", (code) => done({ code }));
  });
  let outcome;
  exited.then((value) => {
    outcome = value;
  });
  for (let attempt = 0; attempt < 60; attempt++) {
    if (outcome)
      throw new Error(
        "Le serveur n'a pas pu demarrer. Consultez le message ci-dessus.",
      );
    if (await ready()) {
      openBrowser();
      const result = await exited;
      if (!stopping && (result.error || result.code !== 0))
        throw new Error(
          "Le serveur s'est arrete. Consultez le message ci-dessus.",
        );
      return;
    }
    await new Promise((done) => setTimeout(done, 500));
  }
  server.kill();
  throw new Error(
    "Le serveur ne repond pas. Fermez cette fenetre puis reessayez.",
  );
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    stopping = true;
    if (server) server.kill();
    else process.exit(0);
  });
launch().catch((error) => {
  console.error("\n" + error.message);
  if (server && server.exitCode === null) server.kill();
  process.exitCode = 1;
});
