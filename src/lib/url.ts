const BASE = import.meta.env.BASE_URL;

/** Base-aware internal link: url('/news') → '/boxclub/news' */
export function url(path: string): string {
  return `${BASE.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

/** True when `path` is the page currently being rendered. */
export function isActive(current: string, path: string): boolean {
  const norm = (s: string) => s.replace(/\/+$/, "") || "/";
  return norm(current) === norm(url(path));
}