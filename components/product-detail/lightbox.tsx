"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import Image from "next/image";
import { createContext, type ReactNode, useCallback, useContext, useState } from "react";

import { getExternalVideoEmbedUrl } from "@/lib/media";
import type { ExternalVideo, Image as ImageType } from "@/lib/media/types";

type LightboxItem =
  | { image: ImageType; type: "image" }
  | { type: "externalVideo"; video: ExternalVideo };

const LightboxContext = createContext<((item: LightboxItem) => void) | null>(null);

interface LightboxProps {
  children: ReactNode;
  label: string;
}

export function Lightbox({ children, label }: LightboxProps) {
  const [activeItem, setActiveItem] = useState<LightboxItem | null>(null);
  const close = useCallback(() => setActiveItem(null), []);
  const embedUrl =
    activeItem?.type === "externalVideo" ? getExternalVideoEmbedUrl(activeItem.video) : null;
  const dialogTitle =
    activeItem?.type === "externalVideo"
      ? `${activeItem.video.alt || label} video`
      : `${label} enlarged`;

  return (
    <LightboxContext.Provider value={setActiveItem}>
      {children}

      <DialogPrimitive.Root open={activeItem !== null} onOpenChange={(open) => !open && close()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-60 bg-black/30 backdrop-blur-sm data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0" />
          <DialogPrimitive.Popup
            className="fixed inset-0 z-60 flex items-center justify-center p-4 outline-none sm:p-10 data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0"
            aria-describedby={undefined}
            onClick={(e) => {
              if (e.target === e.currentTarget) close();
            }}
          >
            <DialogPrimitive.Title className="sr-only">{dialogTitle}</DialogPrimitive.Title>

            <DialogPrimitive.Close className="pointer-events-auto absolute top-4 right-4 z-10 cursor-pointer rounded-full bg-black/50 p-2 text-white transition-opacity hover:opacity-80 focus:ring-2 focus:ring-white focus:outline-hidden">
              <XIcon className="size-5" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>

            {activeItem?.type === "image" ? (
              <div
                className="pointer-events-none relative h-full max-w-full bg-background"
                style={{ aspectRatio: `${activeItem.image.width} / ${activeItem.image.height}` }}
              >
                <Image
                  src={activeItem.image.url}
                  alt={activeItem.image.altText || `${label} enlarged`}
                  fill
                  className="object-contain"
                  sizes="100vw"
                  fetchPriority="high"
                  loading="eager"
                />
              </div>
            ) : null}

            {activeItem?.type === "externalVideo" && embedUrl ? (
              <div className="aspect-video w-full max-w-[min(64rem,calc((100dvh-2rem)*16/9))] overflow-hidden bg-black sm:max-w-[min(64rem,calc((100dvh-5rem)*16/9))]">
                {/* oxlint-disable-next-line react/iframe-missing-sandbox -- Cross-origin YouTube/Vimeo embed validated by getExternalVideoEmbedUrl; opaque sandboxing breaks player scripts. */}
                <iframe
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="size-full border-0"
                  referrerPolicy="strict-origin-when-cross-origin"
                  src={embedUrl}
                  title={activeItem.video.alt || label}
                />
              </div>
            ) : null}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </LightboxContext.Provider>
  );
}

interface LightboxTriggerProps {
  children: ReactNode;
  image: ImageType;
}

export function LightboxTrigger({ children, image }: LightboxTriggerProps) {
  const open = useContext(LightboxContext);
  return (
    <button
      type="button"
      onClick={() => open?.({ image, type: "image" })}
      className="relative h-full w-full cursor-zoom-in"
    >
      {children}
    </button>
  );
}

interface LightboxVideoTriggerProps {
  ariaLabel: string;
  children: ReactNode;
  video: ExternalVideo;
}

export function LightboxVideoTrigger({ ariaLabel, children, video }: LightboxVideoTriggerProps) {
  const open = useContext(LightboxContext);
  return (
    <button
      aria-label={ariaLabel}
      className="group relative size-full cursor-pointer text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      onClick={() => open?.({ type: "externalVideo", video })}
      type="button"
    >
      {children}
    </button>
  );
}
