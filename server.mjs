import express from "express";
import { resolve } from "node:path";
import routes from "./server/routes.mjs";
import { seedWorkspace } from "./server/seed.mjs";
const app = express();
app.use(express.json({ limit: "80kb" }));
seedWorkspace();
app.use(routes);
app.use("/api", (_, res) => res.status(404).json({
  error: "Opération indisponible. Arrêtez le serveur avec Ctrl + C, relancez npm run dev puis actualisez la page.",
}));
const port = Number(process.env.PORT || 3000);
if (process.argv.includes("--production")) {
  app.use(express.static(resolve("dist")));
  app.get("/{*path}", (_, res) => res.sendFile(resolve("dist/index.html")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
app.listen(port, "0.0.0.0", () => console.log("Hugorganize — port " + port));
