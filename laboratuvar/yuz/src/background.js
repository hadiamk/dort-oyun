/**
 * Runs one of this page's modules in the background, so that the page never stutters and no camera picture is missed.
 * Gives a Worker. Its first message says that the module has loaded; its `error` event tells of anything that fails.
 *
 * A worker started from its own address would be free of the policy in index.html, which lets nothing be sent or loaded
 * from elsewhere. One made inside the page, as here, is bound by it, and so is any worker that it starts itself.
 */
export function inBackground(path) {
  const module = new URL(path, import.meta.url);
  return run(`onunhandledrejection = event => { throw event.reason; };
    import("${module}").then(() => postMessage("loaded"));`);
}

/** Whether the browser has something of this name in the background. It may be missing on the page itself. */
export async function hasInBackground(name) {
  const worker = run(`postMessage("${name}" in self);`);
  const { data } = await new Promise((answer, refuse) => {
    worker.onmessage = answer;
    worker.onerror = ({ message }) => refuse(new Error(message));
  });
  worker.terminate();
  return data;
}

const run = code => new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
