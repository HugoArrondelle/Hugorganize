export const canModifyTask = (me, task) =>
  Boolean(
    me &&
      !task.projectArchived &&
      (me.role === "admin" || task.person === me.id),
  );
