import { Router } from "express";
import * as oidc from "openid-client";
import { db } from "./database.mjs";
import { sessionCookie } from "./auth.mjs";
export const oauth = Router();
const configs = new Map();
function providerInfo(name) {
  if (name === "google")
    return {
      issuer: "https://accounts.google.com",
      id: process.env.GOOGLE_CLIENT_ID,
      secret: process.env.GOOGLE_CLIENT_SECRET,
    };
  if (
    name === "microsoft" &&
    /^[a-zA-Z0-9.-]+$/.test(process.env.MICROSOFT_TENANT_ID || "")
  )
    return {
      issuer:
        "https://login.microsoftonline.com/" +
        process.env.MICROSOFT_TENANT_ID +
        "/v2.0",
      id: process.env.MICROSOFT_CLIENT_ID,
      secret: process.env.MICROSOFT_CLIENT_SECRET,
    };
}
async function config(name) {
  const info = providerInfo(name);
  if (!info?.id || !info.secret || !process.env.APP_URL)
    throw Error("Fournisseur non configuré.");
  if (!configs.has(name))
    configs.set(
      name,
      await oidc.discovery(new URL(info.issuer), info.id, info.secret),
    );
  const configured = configs.get(name);
  oidc.enableNonRepudiationChecks(configured);
  return configured;
}
oauth.get("/:provider", async (req, res) => {
  try {
    const name = req.params.provider,
      c = await config(name);
    const state = oidc.randomState(),
      verifier = oidc.randomPKCECodeVerifier();
    const callback = new URL(
      "/api/auth/oauth/" + name + "/callback",
      process.env.APP_URL,
    ).href;
    const link = req.query.link === "1";
    if (link && (!req.user || !req.authenticated))
      return res.redirect("/?authError=Connectez-vous#login");
    db.prepare("DELETE FROM oauth_states WHERE expires<?").run(Date.now());
    db.prepare("INSERT INTO oauth_states VALUES(?,?,?)").run(
      state,
      JSON.stringify({
        name,
        verifier,
        linkPerson: link ? req.user.id : null,
        callback,
      }),
      Date.now() + 600000,
    );
    const url = oidc.buildAuthorizationUrl(c, {
      redirect_uri: callback,
      scope: "openid profile email",
      state,
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: "S256",
    });
    res.cookie("hug-oauth", state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.APP_URL.startsWith("https://"),
      maxAge: 600000,
      path: "/api/auth/oauth",
    });
    res.redirect(url.href);
  } catch {
    res.redirect(
      "/?authError=" +
        encodeURIComponent(
          "Connexion externe indisponible. Vérifiez la configuration du fournisseur.",
        ) +
        "#login",
    );
  }
});
oauth.get("/:provider/callback", async (req, res) => {
  try {
    const cookie = req.headers.cookie
      ?.split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith("hug-oauth="))
      ?.slice(10);
    const state = req.query.state;
    if (typeof state !== "string" || cookie !== state) throw Error();
    const row = db
      .prepare("SELECT data FROM oauth_states WHERE state=? AND expires>?")
      .get(state, Date.now());
    if (!row) throw Error();
    db.prepare("DELETE FROM oauth_states WHERE state=?").run(state);
    res.clearCookie("hug-oauth", { path: "/api/auth/oauth" });
    const data = JSON.parse(row.data);
    if (data.name !== req.params.provider) throw Error();
    const c = await config(data.name);
    const url = new URL(req.originalUrl, process.env.APP_URL);
    const tokens = await oidc.authorizationCodeGrant(c, url, {
      pkceCodeVerifier: data.verifier,
      expectedState: state,
      idTokenExpected: true,
    });
    const claims = tokens.claims();
    if (!claims?.sub || !claims.iss) throw Error();
    let person;
    const existing = db
      .prepare(
        "SELECT person FROM external_accounts WHERE issuer=? AND subject=?",
      )
      .get(claims.iss, claims.sub);
    if (data.linkPerson) {
      if (
        !req.authenticated ||
        req.user?.id !== data.linkPerson ||
        (existing && existing.person !== req.user.id)
      )
        throw Error();
      db.prepare(
        "INSERT INTO external_accounts VALUES(?,?,?) ON CONFLICT(issuer,subject) DO NOTHING",
      ).run(claims.iss, claims.sub, req.user.id);
      person = req.user.id;
    } else person = existing?.person;
    if (!person)
      return res.redirect(
        "/?authError=" +
          encodeURIComponent(
            "Connectez-vous avec votre mot de passe puis associez ce compte depuis Mon profil.",
          ) +
          "#login",
      );
    sessionCookie(res, person);
    res.redirect("/#team");
  } catch {
    res.redirect(
      "/?authError=" +
        encodeURIComponent(
          "La connexion externe a échoué. Réessayez depuis la page de connexion.",
        ) +
        "#login",
    );
  }
});
