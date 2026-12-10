export type ExternalVideoHost = "VIMEO" | "YOUTUBE";

export interface ExternalVideo {
  alt: string;
  embedUrl: string;
  host: ExternalVideoHost;
  id: string;
  originUrl: string;
  previewImage: Image | null;
}

export interface Image {
  altText: string;
  height: number;
  url: string;
  width: number;
}

export interface Video {
  height: number;
  previewImage: Image | null;
  url: string;
  width: number;
}
