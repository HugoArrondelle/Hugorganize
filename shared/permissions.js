export const canModifyTask = (me, task) =>
  Boolean(me && (me.role === "admin" || task.person === me.id));
