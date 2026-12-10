import Image from "next/image";

import { Container } from "@/components/ui/container";
import { Link } from "@/components/ui/link";
import type { Image as ImageType } from "@/lib/media/types";

interface CollectionHeroProps {
  description?: string;
  handle: string;
  image: ImageType;
  title: string;
}

export function CollectionHero({ description, handle, image, title }: CollectionHeroProps) {
  return (
    <Container className="max-md:px-0" data-slot="collection-hero">
      <div className="relative flex aspect-16/9 flex-col justify-end overflow-hidden bg-black text-white md:aspect-8/3">
        <Image
          alt={image.altText || title}
          className="object-cover object-center"
          fetchPriority="high"
          fill
          preload
          sizes="100vw"
          src={image.url}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-black/70 via-black/25 to-transparent"
        />
        <Container className="relative py-5 md:py-10">
          <h1 className="text-3xl sm:text-4xl md:text-5xl">
            <Link href={`/collections/${handle}`}>{title}</Link>
          </h1>
          {description ? (
            <p className="mt-1 max-w-2xl leading-6 text-white/85">{description}</p>
          ) : null}
        </Container>
      </div>
    </Container>
  );
}
