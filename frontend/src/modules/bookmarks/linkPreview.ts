/** Video id of a YouTube link, or null. */
export function youtubeId(raw: string): string | null {
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/)?.[1] ?? null;
    }
    return id && /^[\w-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** The picture to show for a saved link. YouTube works even for links saved before previews existed. */
export function previewImage(bm: { url: string; image?: string | null }): string | null {
  if (bm.image) return bm.image;
  const yt = youtubeId(bm.url);
  return yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : null;
}

/** Category picked from the link, for the card before the server answers. */
export function categoryFromUrl(url: string): "YouTube" | "GitHub" | "Websites" {
  if (youtubeId(url)) return "YouTube";
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host === "github.com" || host === "gitlab.com") return "GitHub";
  } catch {}
  return "Websites";
}

export const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
