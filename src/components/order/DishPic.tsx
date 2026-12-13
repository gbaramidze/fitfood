'use client';

import React from 'react';
import Image from 'next/image';
import { Dish } from '@/types';
import { dishPhoto } from '@/data/dishPhotos';

/** True when the dish has any real photo: a studio cut-out or one uploaded in the admin panel. */
export const hasPic = (d: Dish) => Boolean(dishPhoto(d.id) || d.image);

/**
 * The dish photo for the table: the studio cut-out as is, or the uploaded photo resized by Next
 * (the originals are up to 2.5 MB). Fills its box (the parent sets the size) and is never cropped.
 */
export function DishPic({ dish, sizes, priority }: { dish: Dish; sizes: string; priority?: boolean }) {
  const studio = dishPhoto(dish.id);
  if (studio) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="dp co" src={studio.src} alt="" width={studio.width} height={studio.height} loading={priority ? 'eager' : 'lazy'} decoding="async" />;
  }
  if (!dish.image) return null;
  return (
    <span className="dp up">
      <Image src={dish.image} alt="" fill sizes={sizes} priority={priority} style={{ objectFit: 'contain' }} />
    </span>
  );
}

/** DishPic, or for a dish without a photo a quiet tile with its calories (never a stand-in picture). */
export function DishThumb({ dish, sizes, kcalWord }: { dish: Dish; sizes: string; kcalWord: string }) {
  if (hasPic(dish)) return <DishPic dish={dish} sizes={sizes} />;
  return (
    <span className="dp none" aria-hidden>
      <b>{dish.macros.calories}</b>
      <small>{kcalWord}</small>
    </span>
  );
}
