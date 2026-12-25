"use client";

import { useRef, useState } from "react";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import type { ShopImage } from "../../lib/shop/content";
import {
  GalleryArrowBack,
  GalleryArrowForward,
  GalleryImage,
  GalleryMain,
  GalleryRoot,
  GalleryThumb,
  GalleryThumbImage,
  GalleryThumbs,
  VisuallyHidden,
} from "./StyleShop";

interface ProductGalleryProps {
  images: ShopImage[];
  title: string;
}

// One large image with arrows, and the other images as thumbnails below.
// Arrow keys work while the gallery has focus, and swiping works on touch screens.
// Give it a key that changes with the image set, so it starts at the first image.
export default function ProductGallery({ images, title }: ProductGalleryProps) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const count = images.length;
  const current = images[index];
  if (!current) return null;

  // step: 1 for next, -1 for previous; wraps around at both ends
  const go = (step: 1 | -1) => setIndex((i) => (i + step + count) % count);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (count < 2) return;
    if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
  };
  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || count < 2) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(deltaX) > 50) go(deltaX < 0 ? 1 : -1);
  };

  return (
    <GalleryRoot
      aria-roledescription="carousel"
      aria-label={`Images of ${title}`}
      onKeyDown={onKeyDown}
    >
      <GalleryMain onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <GalleryImage
          key={current.url}
          src={current.url}
          alt={current.alt || title}
          fill
          sizes="(max-width: 820px) 90vw, 55vw"
          priority={index === 0}
        />
        {count > 1 && (
          <>
            <GalleryArrowBack type="button" aria-label="Previous image" onClick={() => go(-1)}>
              <PlayArrowRoundedIcon />
            </GalleryArrowBack>
            <GalleryArrowForward type="button" aria-label="Next image" onClick={() => go(1)}>
              <PlayArrowRoundedIcon />
            </GalleryArrowForward>
          </>
        )}
        <VisuallyHidden aria-live="polite">
          Image {index + 1} of {count}
        </VisuallyHidden>
      </GalleryMain>

      {count > 1 && (
        <GalleryThumbs>
          {images.map((image, i) => (
            <li key={image.url}>
              <GalleryThumb
                type="button"
                aria-label={`Show image ${i + 1} of ${count}`}
                aria-current={i === index ? "true" : undefined}
                onClick={() => setIndex(i)}
              >
                <GalleryThumbImage src={image.url} alt="" fill sizes="96px" />
              </GalleryThumb>
            </li>
          ))}
        </GalleryThumbs>
      )}
    </GalleryRoot>
  );
}
