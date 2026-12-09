// @ts-expect-error glue gerado pelo wasm-bindgen (JS puro)
import { initSync, call as rawCall } from "./glue.js";
import { WASM_BASE64 } from "./wasm-bytes";

let ready = false;
/** Chama uma regra do núcleo Rust (rust/core) por nome; argumentos e retorno em JSON. Datas trafegam como ms UTC. */
export function rs<T>(name: string, ...args: unknown[]): T {
  if (!ready) { initSync({ module: Buffer.from(WASM_BASE64, "base64") }); ready = true; }
  const r = rawCall(name, JSON.stringify(args, (_k, v) => (v === undefined ? null : v)));
  return JSON.parse(r) as T;
}
export const ms = (d: Date) => d.getTime();
