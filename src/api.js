async function readResponse(response) {
  const fallback =
    "Le serveur ne reconnaît pas cette opération. Arrêtez-le avec Ctrl + C, relancez npm run dev puis actualisez la page.";
  const isJson = response.headers
    .get("content-type")
    ?.includes("application/json");
  if (!response.ok) {
    if (response.status === 401)
      window.dispatchEvent(new Event("hug-unauthorized"));
    if (!isJson) throw Error(fallback);
    const data = await response.json();
    throw Error(data.error || "Échec de l’enregistrement.");
  }
  return response;
}
export async function fetchWorkspace() {
  const response = await readResponse(await fetch("/api/workspace"));
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("Le serveur ne répond pas avec les données attendues.");
  return response.json();
}
export async function saveItem(type, id, data) {
  const url =
    type === "task"
      ? "tasks" + (id ? "/" + encodeURIComponent(id) : "")
      : type === "project"
        ? "projects"
        : "people";
  const response = await readResponse(
    await fetch("/api/" + url, {
      method: id ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
  return response.json();
}
export async function postDcr(path, data) {
  await readResponse(
    await fetch("/api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
  );
}
export async function accountRequest(path, data, method = "POST") {
  const response = await fetch("/api/" + path, {
    method: data === undefined ? "GET" : method,
    headers: data === undefined ? {} : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("auth/"))
      window.dispatchEvent(new Event("hug-unauthorized"));
    const message = await response.json().catch(() => ({}));
    throw Error(message.error || "Opération impossible. Réessayez.");
  }
  return response.status === 204 ? null : response.json();
}
