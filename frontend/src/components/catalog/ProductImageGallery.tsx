import React, { useState } from 'react';
import type { ProductImage } from '@/types/catalog';

interface ProductImageGalleryProps {
  images?: ProductImage[];
  fallbackUrl?: string | null;
  productName: string;
}

export const ProductImageGallery: React.FC<ProductImageGalleryProps> = ({
  images = [],
  fallbackUrl,
  productName,
}) => {
  // Collect all valid image URLs
  const allImages = React.useMemo(() => {
    const list: string[] = [];
    if (fallbackUrl) list.push(fallbackUrl);
    images.forEach((img) => {
      if (img.image && !list.includes(img.image)) {
        list.push(img.image);
      }
    });
    return list;
  }, [images, fallbackUrl]);

  const [selectedIndex, setSelectedIndex] = useState(0);

  const currentImage = allImages[selectedIndex] || allImages[0] || null;

  return (
    <div className="flex flex-col gap-4">
      {/* Primary Display Image */}
      <div className="aspect-square w-full rounded-2xl bg-gray-100 dark:bg-slate-800 overflow-hidden border border-gray-200 dark:border-slate-800 relative shadow-sm">
        {currentImage ? (
          <img
            src={currentImage}
            alt={productName}
            className="w-full h-full object-cover object-center transition-all duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 dark:text-slate-500 bg-gray-50 dark:bg-slate-900">
            <span>No image available</span>
          </div>
        )}
      </div>

      {/* Thumbnails strip */}
      {allImages.length > 1 && (
        <div className="flex items-center gap-2.5 sm:gap-3 overflow-x-auto pb-2 scrollbar-thin">
          {allImages.map((url, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 flex-shrink-0 transition-all ${
                selectedIndex === idx
                  ? 'border-brand-600 dark:border-brand-500 ring-2 ring-brand-200 dark:ring-brand-900'
                  : 'border-gray-200 dark:border-slate-700 hover:border-gray-400 dark:hover:border-slate-500 opacity-70 hover:opacity-100'
              }`}
            >
              <img
                src={url}
                alt={`${productName} thumbnail ${idx + 1}`}
                className="w-full h-full object-cover object-center"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
