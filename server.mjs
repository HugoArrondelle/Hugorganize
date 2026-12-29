import { ensureCategories } from "./server/categories.mjs";
import { trackChanges } from "./server/change-context.mjs";
import { auth, attachUser, requireUser, sameOrigin } from "./server/auth.mjs";
import { oauth } from "./server/oauth.mjs";
import { migrateTeams } from "./server/permissions.mjs";
import express from "express";
import { resolve } from "node:path";
import routes from "./server/routes.mjs";
import { seedWorkspace } from "./server/seed.mjs";
const app = express();
app.use("/api/backup/restore", express.json({ limit: "30mb" }));
app.use(express.json({ limit: "700kb" }));
seedWorkspace();
migrateTeams();
ensureCategories();
app.use(attachUser);
app.use("/api", sameOrigin);
app.use("/api/auth/oauth", oauth);
app.use("/api/auth", auth);
app.use("/api", requireUser);
app.use(trackChanges);
app.use(routes);
app.use("/api", (_, res) =>
  res.status(404).json({
    error:
      "Opération indisponible. Arrêtez le serveur avec Ctrl + C, relancez npm run dev puis actualisez la page.",
  }),
);
app.use("/api", (error, req, res, next) => {
  if (error.code?.startsWith("SQLITE_CONSTRAINT"))
    return res.status(409).json({
      error: "Cette information est déjà utilisée. Actualisez la page.",
    });
  if (error.type === "entity.too.large")
    return res
      .status(413)
      .json({ error: "Le fichier ou le formulaire est trop volumineux." });
  if (error instanceof SyntaxError)
    return res.status(400).json({ error: "Formulaire invalide." });
  console.error("API error", error.code || error.name);
  res.status(500).json({ error: "L’opération a échoué. Réessayez." });
});
const port = Number(process.env.PORT || 3000);
if (process.argv.includes("--production")) {
  app.use(
    express.static(resolve("dist"), {
      setHeaders(res, path) {
        if (path.endsWith(".html")) res.set("Cache-Control", "no-store");
      },
    }),
  );
  app.get("/{*path}", (_, res) =>
    res.set("Cache-Control", "no-store").sendFile(resolve("dist/index.html")),
  );
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: {
      middlewareMode: true,
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/.data/**",
          "**/*.sqlite*",
          "**/server/**",
          "**/tests/**",
        ],
      },
    },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
export const server = app.listen(port, "0.0.0.0", () =>
  console.log("Hugorganize — port " + port),
);
