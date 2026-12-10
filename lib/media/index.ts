import type { ExternalVideo } from "@/lib/media/types";

const YOUTUBE_HOSTS = new Set([
  "www.youtube-nocookie.com",
  "www.youtube.com",
  "youtube-nocookie.com",
  "youtube.com",
]);

export function getExternalVideoEmbedUrl(
  video: Pick<ExternalVideo, "embedUrl" | "host">,
): string | null {
  let url: URL;
  try {
    url = new URL(video.embedUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;

  if (video.host === "YOUTUBE") {
    if (!YOUTUBE_HOSTS.has(url.hostname) || !url.pathname.startsWith("/embed/")) return null;
    url.hostname = "www.youtube-nocookie.com";
    url.searchParams.set("autoplay", "1");
    url.searchParams.set("playsinline", "1");
    url.searchParams.set("rel", "0");
    return url.toString();
  }

  if (video.host === "VIMEO") {
    if (url.hostname !== "player.vimeo.com" || !url.pathname.startsWith("/video/")) return null;
    url.searchParams.set("autoplay", "1");
    url.searchParams.set("dnt", "1");
    return url.toString();
  }

  return null;
}
