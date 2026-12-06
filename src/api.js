export async function fetchWorkspace() {
  const response = await fetch("/api/workspace");
  if (!response.ok) throw Error();
  return response.json();
}
export async function saveItem(type, id, data) {
  const url =
    type === "task"
      ? "tasks" + (id ? "/" + id : "")
      : type === "project"
        ? "projects"
        : "people";
  const res = await fetch("/api/" + url, {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok)
    throw Error((await res.json()).error || "Échec de l’enregistrement.");
}
export async function postDcr(path, data) {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok)
    throw Error((await response.json()).error || "Échec de l’enregistrement.");
}
