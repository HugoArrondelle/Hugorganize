import { once } from "node:events";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { rmSync } from "node:fs";
test("Google et Microsoft avec fournisseur simulé et jetons signés", async (t) => {
  process.env.HUGORGANIZE_DATA = mkdtempSync("/tmp/hugo-oauth-");
  process.env.PORT = "0";
  process.env.APP_URL = "http://localhost:0";
  process.argv.push("--production");
  process.env.GOOGLE_CLIENT_ID = "local-test-client";
  process.env.GOOGLE_CLIENT_SECRET = "fake-test-secret";
  process.env.MICROSOFT_CLIENT_ID = "local-test-client";
  process.env.MICROSOFT_CLIENT_SECRET = "fake-test-secret";
  process.env.MICROSOFT_TENANT_ID = "test-tenant";
  const nativeFetch = globalThis.fetch;
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const key = {
    ...publicKey.export({ format: "jwk" }),
    use: "sig",
    alg: "RS256",
    kid: "test-key",
  };
  const google = "https://accounts.google.com",
    microsoft = "https://login.microsoftonline.com/test-tenant/v2.0";
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  function token(issuer) {
    const now = Math.floor(Date.now() / 1000),
      body =
        encode({ alg: "RS256", kid: "test-key" }) +
        "." +
        encode({
          iss: issuer,
          sub: "test-subject",
          aud: "local-test-client",
          iat: now,
          exp: now + 600,
        });
    return (
      body +
      "." +
      sign("RSA-SHA256", Buffer.from(body), privateKey).toString("base64url")
    );
  }
  globalThis.fetch = async (url, options) => {
    const u = new URL(url instanceof Request ? url.url : url);
    if (u.protocol === "http:") return nativeFetch(url, options);
    const issuer = u.hostname === "accounts.google.com" ? google : microsoft;
    const json = (data) =>
      new Response(JSON.stringify(data), {
        headers: { "content-type": "application/json" },
      });
    if (u.pathname.includes(".well-known"))
      return json({
        issuer,
        authorization_endpoint: issuer + "/authorize",
        token_endpoint: issuer + "/token",
        jwks_uri: issuer + "/jwks",
        response_types_supported: ["code"],
        subject_types_supported: ["public"],
        id_token_signing_alg_values_supported: ["RS256"],
        token_endpoint_auth_methods_supported: [
          "client_secret_post",
          "client_secret_basic",
        ],
        code_challenge_methods_supported: ["S256"],
      });
    if (u.pathname.endsWith("/token")) {
      const bad = new URLSearchParams(options.body).get("code") === "bad-token";
      const valid = token(issuer);
      return json({
        access_token: "test-access-token",
        token_type: "Bearer",
        id_token: bad
          ? valid.slice(0, valid.lastIndexOf(".") + 1) + "invalidsignature"
          : valid,
      });
    }
    if (u.pathname.endsWith("/jwks")) return json({ keys: [key] });
    throw Error("Unexpected destination");
  };
  const { server } = await import("../server.mjs");
  const { db } = await import("../server/database.mjs");
  if (!server.listening) await once(server, "listening");
  t.after(async () => {
    globalThis.fetch = nativeFetch;
    await new Promise((resolve) => server.close(resolve));
    db.close();
    rmSync(process.env.HUGORGANIZE_DATA, { recursive: true, force: true });
  });
  process.env.APP_URL = "http://localhost:" + server.address().port;
  const base = process.env.APP_URL;
  async function get(path, cookie) {
    return nativeFetch(base + path, {
      headers: cookie ? { cookie } : {},
      redirect: "manual",
    });
  }
  const setup = await nativeFetch(base + "/api/auth/setup", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Test Admin",
      email: "test@example.test",
      password: "Testing-Password-123",
    }),
  });
  assert.equal(setup.status, 200);
  const session = setup.headers.get("set-cookie").split(";")[0];
  for (const provider of ["google", "microsoft"]) {
    const start = await get("/api/auth/oauth/" + provider + "?link=1", session);
    assert.equal(start.status, 302);
    const state = new URL(start.headers.get("location")).searchParams.get(
      "state",
    );
    assert.ok(state);
    const cookie =
      session + "; " + start.headers.get("set-cookie").split(";")[0];
    const callback =
      "/api/auth/oauth/" +
      provider +
      "/callback?state=" +
      state +
      "&code=test-code";
    const result = await get(callback, cookie);
    assert.equal(result.headers.get("location"), "/#team");
    assert.equal(
      (await get(callback, cookie)).headers
        .get("location")
        .includes("authError"),
      true,
    );
    const login = await get("/api/auth/oauth/" + provider);
    const loginState = new URL(login.headers.get("location")).searchParams.get(
      "state",
    );
    const logged = await get(
      "/api/auth/oauth/" +
        provider +
        "/callback?state=" +
        loginState +
        "&code=test-code",
      login.headers.get("set-cookie").split(";")[0],
    );
    assert.equal(logged.headers.get("location"), "/#team");
    assert.ok(logged.headers.get("set-cookie").includes("hug-session="));
    const invalid = await get("/api/auth/oauth/" + provider);
    const invalidState = new URL(
      invalid.headers.get("location"),
    ).searchParams.get("state");
    const rejected = await get(
      "/api/auth/oauth/" +
        provider +
        "/callback?state=" +
        invalidState +
        "&code=bad-token",
      invalid.headers.get("set-cookie").split(";")[0],
    );
    assert.ok(rejected.headers.get("location").includes("authError"));
  }
  const forged = await get(
    "/api/auth/oauth/google/callback?state=forged&code=forged",
  );
  assert.ok(forged.headers.get("location").includes("authError"));
});
