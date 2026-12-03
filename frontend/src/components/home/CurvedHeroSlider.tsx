import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles, Play, Pause } from 'lucide-react';
import { useGetHeroBannersQuery } from '@/services/catalogApi';

export interface SlideItem {
  id: string;
  title: string;
  subtitle: string;
  targetUrl: string;
  imageUrl: string;
  accentGlow: string;
  tag: string;
  priceNote: string;
}

// Default fallback slides with optimized Cloudinary delivery parameters
export const DEFAULT_SLIDES: SlideItem[] = [
  {
    id: '1',
    title: 'Habesha Heritage',
    subtitle: 'Handwoven Shema Cotton & Golden Tibeb',
    targetUrl: '/products?category=68',
    imageUrl:
      'https://res.cloudinary.com/dheg0kjs0/image/upload/f_auto,q_auto,w_1000,c_limit/v1793285948/eyoel-kahssay-Ma8X7LUr1gM-unsplash.webp',
    accentGlow: 'rgba(217, 119, 6, 0.25)', // warm amber
    tag: 'Cultural Heritage',
    priceNote: 'From ETB 2,400',
  },
  {
    id: '2',
    title: 'Modern Fashion',
    subtitle: 'Contemporary Dresses, Chinos & Casuals',
    targetUrl: '/products?category=70',
    imageUrl:
      'https://res.cloudinary.com/dheg0kjs0/image/upload/f_auto,q_auto,w_1000,c_limit/v1793285939/ola-szkolda-14P-6ySPm2Q-unsplash.webp',
    accentGlow: 'rgba(244, 63, 94, 0.25)', // rose
    tag: 'Trending Styles',
    priceNote: 'From ETB 1,150',
  },
  {
    id: '3',
    title: 'Everyday Wardrobe',
    subtitle: 'Premium Casual Wear, Chinos & Shirts',
    targetUrl: '/products?category=69',
    imageUrl:
      'https://res.cloudinary.com/dheg0kjs0/image/upload/f_auto,q_auto,w_1000,c_limit/v1793285938/anas-cherur-4viKUnEGTq4-unsplash.webp',
    accentGlow: 'rgba(99, 102, 241, 0.25)', // indigo
    tag: 'Wardrobe Essentials',
    priceNote: 'From ETB 850',
  },
  {
    id: '4',
    title: 'Home & Appliances',
    subtitle: 'Modern Cookware, Living & Home Essentials',
    targetUrl: '/products?category=62',
    imageUrl:
      'https://res.cloudinary.com/dheg0kjs0/image/upload/f_auto,q_auto,w_1000,c_limit/v1793285941/daniel-norris-ZN_86cZrSN0-unsplash.webp',
    accentGlow: 'rgba(16, 185, 129, 0.25)', // emerald
    tag: 'Home & Living',
    priceNote: 'From ETB 1,450',
  },
  {
    id: '5',
    title: 'Electronics & Tech',
    subtitle: 'Audio, Laptops & Smart Productivity Gear',
    targetUrl: '/products?category=60',
    imageUrl:
      'https://res.cloudinary.com/dheg0kjs0/image/upload/f_auto,q_auto,w_1000,c_limit/v1793285935/firmbee-com-2mc2B5iX6as-unsplash.webp',
    accentGlow: 'rgba(59, 130, 246, 0.25)', // blue
    tag: 'Smart Tech',
    priceNote: 'From ETB 3,500',
  },
];

export const CurvedHeroSlider: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Live query to the HeroBanner database endpoint
  const { data: dbBanners } = useGetHeroBannersQuery();

  // Prefer database records, fall back seamlessly to default slides
  const slides: SlideItem[] = useMemo(() => {
    if (dbBanners && dbBanners.length > 0) {
      return dbBanners.map((b) => ({
        id: String(b.id),
        title: b.title,
        subtitle: b.subtitle,
        targetUrl: b.target_url,
        imageUrl: b.image_url,
        accentGlow: b.accent_glow || 'rgba(59, 130, 246, 0.25)',
        tag: b.tag || 'Featured',
        priceNote: b.price_note || '',
      }));
    }
    return DEFAULT_SLIDES;
  }, [dbBanners]);

  // Preload slide images on mount for instantaneous, zero-delay transitions
  useEffect(() => {
    slides.forEach((slide) => {
      const img = new Image();
      img.src = slide.imageUrl;
    });
  }, [slides]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  }, [slides.length]);

  // Smooth auto-advance timer
  useEffect(() => {
    if (!isPlaying || isHovered) return;
    const interval = setInterval(handleNext, 4500);
    return () => clearInterval(interval);
  }, [isPlaying, isHovered, handleNext]);

  // Mobile swipe gestures
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  const safeIndex = activeIndex < slides.length ? activeIndex : 0;
  const currentSlide = slides[safeIndex] || DEFAULT_SLIDES[0];

  return (
    <div
      className="relative w-full"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Dynamic ambient background glow matching active slide */}
      <div
        className="absolute inset-0 -top-8 blur-3xl pointer-events-none transition-all duration-700 opacity-60 rounded-full"
        style={{ background: currentSlide.accentGlow }}
      />

      {/* Panoramic Curved Container with Arch Horizon */}
      <div
        data-carousel-track="true"
        className="relative w-full overflow-hidden bg-slate-950 rounded-t-[36px] sm:rounded-t-[54px] lg:rounded-t-[64px] border-t border-slate-800/80 shadow-2xl pt-6 sm:pt-8 pb-8 sm:pb-10 px-4 sm:px-6 lg:px-8"
      >
        {/* Subtle curved rim highlight */}
        <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

        {/* Category Navigation Pills (Fast option for jumping directly to any slide) */}
        <div className="flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2 mb-6 sm:mb-8 overflow-x-auto no-scrollbar py-1 px-1">
          {slides.map((slide, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`text-xs sm:text-sm font-medium px-3 sm:px-4 py-1.5 rounded-full whitespace-nowrap transition-all duration-300 ${
                  isActive
                    ? 'bg-white text-slate-950 shadow-md font-semibold scale-105'
                    : 'bg-white/10 text-slate-300 hover:bg-white/15 hover:text-white border border-white/5'
                }`}
              >
                {slide.title}
              </button>
            );
          })}
        </div>

        {/* 60FPS Hardware-Accelerated Panoramic Stage */}
        <div className="relative w-full max-w-5xl mx-auto h-[380px] sm:h-[440px] md:h-[480px] flex items-center justify-center">
          {slides.map((slide, idx) => {
            // Calculate relative offset: 0 = center, 1 = right, -1 = left, etc.
            let offset = idx - safeIndex;
            if (offset < -2) offset += slides.length;
            if (offset > 2) offset -= slides.length;

            const isCenter = offset === 0;
            const isLeft = offset === -1;
            const isRight = offset === 1;
            const isVisible = isCenter || isLeft || isRight;

            // Compute hardware-accelerated transform without layout reflow
            let transformStyle = 'translate3d(0, 0, 0) scale(0.85)';
            let opacity = 0;
            let zIndex = 0;
            let pointerEvents: 'auto' | 'none' = 'none';

            if (isCenter) {
              transformStyle = 'translate3d(0, 0, 0) scale(1)';
              opacity = 1;
              zIndex = 30;
              pointerEvents = 'auto';
            } else if (isLeft) {
              transformStyle = 'translate3d(-65%, 0, 0) scale(0.88)';
              opacity = 0.5;
              zIndex = 20;
              pointerEvents = 'auto';
            } else if (isRight) {
              transformStyle = 'translate3d(65%, 0, 0) scale(0.88)';
              opacity = 0.5;
              zIndex = 20;
              pointerEvents = 'auto';
            }

            return (
              <div
                key={slide.id}
                onClick={() => {
                  if (!isCenter) setActiveIndex(idx);
                }}
                style={{
                  transform: transformStyle,
                  opacity: isVisible ? opacity : 0,
                  zIndex,
                  pointerEvents,
                  willChange: 'transform, opacity',
                  transition: 'transform 450ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 450ms ease',
                }}
                className={`absolute w-[min(272px,calc(100%-0.5rem))] sm:w-[380px] md:w-[440px] lg:w-[480px] h-[360px] sm:h-[420px] md:h-[460px] rounded-3xl overflow-hidden shadow-2xl select-none cursor-pointer ${
                  isCenter ? 'ring-1 ring-white/20' : 'hover:opacity-75'
                }`}
              >
                {/* Background Image with optimized loading */}
                <img
                  src={slide.imageUrl}
                  alt={slide.title}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  className="w-full h-full object-cover object-center"
                />

                {/* Dark Vignette & Color Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

                {/* Top Badge */}
                <div className="absolute top-4 left-4 right-4 z-10 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-black/50 text-white backdrop-blur-md border border-white/15 shadow-sm">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    {slide.tag}
                  </span>
                  {slide.priceNote && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-white/15 text-slate-200 backdrop-blur-md border border-white/10">
                      {slide.priceNote}
                    </span>
                  )}
                </div>

                {/* Bottom Content Card */}
                <div className="absolute bottom-0 inset-x-0 p-4 sm:p-6 z-10 text-white flex flex-col justify-end">
                  <h3 className="font-bold text-xl sm:text-2xl lg:text-3xl tracking-tight leading-snug drop-shadow-sm">
                    {slide.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 line-clamp-1">
                    {slide.subtitle}
                  </p>

                  <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <Link
                      to={slide.targetUrl}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold bg-white hover:bg-slate-100 text-slate-900 px-4 sm:px-5 py-2.5 rounded-xl shadow-md transition-all hover:scale-[1.02] active:scale-[0.98]"
                    >
                      Shop Collection
                      <ArrowRight className="w-3.5 h-3.5 text-slate-900" />
                    </Link>

                    <span className="text-xs text-slate-400 font-medium">
                      Verified Ethiopian Catalog
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Carousel Navigation Controls */}
        <div className="relative flex items-center justify-between max-w-5xl mx-auto mt-6 z-30 px-2 sm:px-4">
          {/* Prev Arrow */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous Slide"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white backdrop-blur-md border border-white/15 flex items-center justify-center transition-all shadow-md hover:scale-105 active:scale-95"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {/* Center Pill Indicators & Play/Pause */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              {slides.map((_, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Go to slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      isActive
                        ? 'w-7 sm:w-9 bg-white shadow-sm'
                        : 'w-2 sm:w-2.5 bg-white/30 hover:bg-white/50'
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
              className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Next Arrow */}
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next Slide"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-white/20 active:bg-white/30 text-white backdrop-blur-md border border-white/15 flex items-center justify-center transition-all shadow-md hover:scale-105 active:scale-95"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
