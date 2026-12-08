import { AsyncLocalStorage } from "node:async_hooks";
export const changeContext = new AsyncLocalStorage();
export const trackChanges = (req, res, next) =>
  changeContext.run(
    { actor: req.user?.id || "system", name: req.user?.name || "Système" },
    next,
  );
