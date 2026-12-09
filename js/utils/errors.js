/**
 * Centralized error types, reporting, and global error boundaries.
 */

export class GameError extends Error {
  constructor(message, { code = "GAME_ERROR", context = "unknown", cause = null } = {}) {
    super(message);
    this.name = "GameError";
    this.code = code;
    this.context = context;
    if (cause) this.cause = cause;
  }
}

let errorHandlerCallback = null;
let globalHandlersInstalled = false;

export function setErrorReporter(callback) {
  errorHandlerCallback = typeof callback === "function" ? callback : null;
}

export function reportError(context, error, userMessage = "", options = {}) {
  const { fatal = false, silent = false } = options;
  const errObj = error instanceof Error ? error : new Error(String(error));
  const label = `[EclipseArchimedes:${context}]`;

  console.error(label, errObj);

  if (!silent && errorHandlerCallback) {
    try {
      const displayMsg = userMessage || errObj.message || "An unexpected error occurred.";
      errorHandlerCallback({ context, error: errObj, message: displayMsg, fatal });
    } catch (cbErr) {
      console.error("[EclipseArchimedes:ErrorReporter]", cbErr);
    }
  }

  return errObj;
}

export function installGlobalErrorHandlers() {
  if (globalHandlersInstalled || typeof window === "undefined") return;
  globalHandlersInstalled = true;

  window.addEventListener("error", (event) => {
    const err = event.error || new Error(event.message || "Unhandled script error");
    reportError("WindowError", err, "Something went wrong while running the game.");
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
    reportError("UnhandledPromise", reason, "An async game operation failed.");
  });
}
