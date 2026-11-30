// Random per-browser id for guest ownership (Step 11 §8). Not linked to identity.
const K = "tt.device";
export function deviceId(): string {
  let v = localStorage.getItem(K);
  if (!v) {
    v = crypto.randomUUID();
    localStorage.setItem(K, v);
  }
  return v;
}
