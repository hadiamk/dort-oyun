// The neural network, PhysNet v3 of the CRVSE project. It runs in the background: sent a stretch of small face pictures,
// it sends back the pulse wave it sees in them, one value for each picture.
import * as ort from "../vendor/onnxruntime-web/ort.wasm.bundle.min.mjs";
import { SMALL } from "./face.js";

const at = path => new URL(path, import.meta.url).href;
ort.env.wasm.wasmPaths = { wasm: at("../vendor/onnxruntime-web/ort-wasm-simd-threaded.wasm") };
ort.env.wasm.numThreads = 1; // more need a server setting that GitHub Pages does not have
const network = await ort.InferenceSession.create(at("../model/physnet-v3.onnx"), { executionProviders: ["wasm"] });

onmessage = async ({ data: pictures }) => {
  const clip = new ort.Tensor("float32", level(pictures), [1, 3, pictures.length / (3 * SMALL * SMALL), SMALL, SMALL]);
  postMessage((await network.run({ clip })).bvp.data);
};

/** Red, green and blue apart, each with a mean of 0 and a spread of 1 over the stretch, as the network learned them. */
function level(pictures) {
  const count = pictures.length / 3, values = new Float32Array(pictures.length);
  for (let colour = 0; colour < 3; colour++) {
    let sum = 0, squares = 0;
    for (let i = colour; i < pictures.length; i += 3) {
      sum += pictures[i];
      squares += pictures[i] ** 2;
    }
    const mean = sum / count, spread = Math.sqrt(squares / count - mean ** 2) + 1e-6;
    for (let i = 0; i < count; i++) values[colour * count + i] = (pictures[i * 3 + colour] - mean) / spread;
  }
  return values;
}
