import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';

interface SlideItem {
  id: string;
  title: string;
  subtitle: string;
  targetUrl: string;
  imageUrl: string;
  accentColor: string;
  tag: string;
}

export const SLIDES_DATA: SlideItem[] = [
  {
    id: 'heritage',
    title: 'Habesha Heritage',
    subtitle: 'Handwoven Shema Cotton & Tibeb',
    targetUrl: '/products?category=68',
    imageUrl: 'https://res.cloudinary.com/dheg0kjs0/image/upload/v1793285948/eyoel-kahssay-Ma8X7LUr1gM-unsplash.webp',
    accentColor: 'from-amber-600/90 to-amber-950/90',
    tag: 'Cultural Heritage',
  },
  {
    id: 'footwear',
    title: 'Artisan Footwear',
    subtitle: 'Full-Grain Leather & Boots',
    targetUrl: '/products?category=71',
    imageUrl: 'https://res.cloudinary.com/dheg0kjs0/image/upload/v1793285941/daniel-norris-ZN_86cZrSN0-unsplash.webp',
    accentColor: 'from-emerald-700/90 to-emerald-950/90',
    tag: 'Handcrafted',
  },
  {
    id: 'fashion',
    title: 'Modern Fashion',
    subtitle: 'Dresses, Chinos & Casual Wear',
    targetUrl: '/products?category=58',
    imageUrl: 'https://res.cloudinary.com/dheg0kjs0/image/upload/v1793285939/ola-szkolda-14P-6ySPm2Q-unsplash.webp',
    accentColor: 'from-rose-600/90 to-rose-950/90',
    tag: 'Trending Now',
  },
  {
    id: 'audio',
    title: 'Audio & Gadgets',
    subtitle: 'Noise-Canceling & Hi-Fi Sound',
    targetUrl: '/products?category=60',
    imageUrl: 'https://res.cloudinary.com/dheg0kjs0/image/upload/v1793285938/anas-cherur-4viKUnEGTq4-unsplash.webp',
    accentColor: 'from-blue-600/90 to-blue-950/90',
    tag: 'Top Electronics',
  },
  {
    id: 'tech',
    title: 'Tech & Workspaces',
    subtitle: 'Laptops, SSDs & Office Gear',
    targetUrl: '/products?category=61',
    imageUrl: 'https://res.cloudinary.com/dheg0kjs0/image/upload/v1793285935/firmbee-com-2mc2B5iX6as-unsplash.webp',
    accentColor: 'from-indigo-700/90 to-indigo-950/90',
    tag: 'Productivity',
  },
];

export const CurvedHeroSlider: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(2);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // Auto-advance slider every 4.5 seconds when not hovered
  useEffect(() => {
    if (isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES_DATA.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? SLIDES_DATA.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % SLIDES_DATA.length);
  };

  // Touch swipe support for mobile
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

  return (
    <div
      className="relative w-full"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* 3D Curved Filmstrip Frame */}
      <div className="relative w-full overflow-hidden bg-slate-950 rounded-t-[32px] sm:rounded-t-[48px] lg:rounded-t-[64px] border-t-4 border-slate-900 shadow-2xl pt-6 sm:pt-8 pb-8 sm:pb-12 px-3 sm:px-6 lg:px-8">
        {/* Subtle curved top aesthetic overlay */}
        <div className="absolute top-0 inset-x-0 h-4 bg-gradient-to-b from-black/40 to-transparent pointer-events-none z-20" />

        {/* Carousel Cards Track */}
        <div className="relative flex items-center justify-center gap-2 sm:gap-4 lg:gap-6 py-2 overflow-visible">
          {SLIDES_DATA.map((slide, idx) => {
            const isCenter = idx === activeIndex;
            const diff = (idx - activeIndex + SLIDES_DATA.length) % SLIDES_DATA.length;
            const isNeighbor = diff === 1 || diff === SLIDES_DATA.length - 1;

            return (
              <div
                key={slide.id}
                onClick={() => setActiveIndex(idx)}
                className={`relative cursor-pointer transition-all duration-500 ease-out select-none rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl flex-shrink-0 group ${
                  isCenter
                    ? 'w-64 sm:w-80 lg:w-96 h-80 sm:h-[400px] lg:h-[460px] scale-100 z-20 ring-2 ring-white/30 shadow-blue-500/10'
                    : isNeighbor
                    ? 'hidden md:block md:w-56 lg:w-72 h-72 sm:h-[350px] lg:h-[410px] scale-95 opacity-80 z-10 hover:opacity-100'
                    : 'hidden lg:block lg:w-56 h-[320px] lg:h-[360px] scale-90 opacity-50 z-0 hover:opacity-80'
                }`}
              >
                {/* Image */}
                <img
                  src={slide.imageUrl}
                  alt={slide.title}
                  loading="lazy"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
                />

                {/* Dark Vignette / Gradient Overlay */}
                <div
                  className={`absolute inset-0 bg-gradient-to-t ${slide.accentColor} transition-opacity duration-300 ${
                    isCenter ? 'opacity-70 group-hover:opacity-80' : 'opacity-85'
                  }`}
                />

                {/* Tag Pill */}
                <div className="absolute top-3 sm:top-4 left-3 sm:left-4 z-10">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-black/40 text-white backdrop-blur-md border border-white/20">
                    <Sparkles className="w-3 h-3 text-amber-300" />
                    {slide.tag}
                  </span>
                </div>

                {/* Content Overlay */}
                <div className="absolute bottom-0 inset-x-0 p-4 sm:p-6 z-10 flex flex-col justify-end text-white">
                  <h3 className="font-bold text-xl sm:text-2xl tracking-tight leading-tight drop-shadow-md">
                    {slide.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-200 mt-1 line-clamp-1 drop-shadow">
                    {slide.subtitle}
                  </p>

                  <div className="mt-4 flex items-center justify-between">
                    <Link
                      to={slide.targetUrl}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold bg-white text-slate-900 px-4 py-2 rounded-full hover:bg-brand-50 hover:text-brand-700 transition-all shadow-md group/btn"
                    >
                      Shop Category
                      <ArrowRight className="w-3.5 h-3.5 group-hover/btn:translate-x-1 transition-transform" />
                    </Link>
                    <span className="text-[11px] font-medium text-slate-300/80">
                      Explore 80+ items
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Prev / Next Navigation Arrows */}
        <button
          onClick={handlePrev}
          aria-label="Previous Slide"
          className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/60 hover:bg-black/90 text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all shadow-lg hover:scale-105 active:scale-95"
        >
          <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
        <button
          onClick={handleNext}
          aria-label="Next Slide"
          className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/60 hover:bg-black/90 text-white backdrop-blur-md border border-white/20 flex items-center justify-center transition-all shadow-lg hover:scale-105 active:scale-95"
        >
          <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* Pill Pagination Indicators (As seen in the screenshot) */}
        <div className="flex items-center justify-center gap-2 mt-6 sm:mt-8 z-30 relative">
          {SLIDES_DATA.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setActiveIndex(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === activeIndex
                  ? 'w-10 bg-blue-500 shadow-sm shadow-blue-500/50'
                  : 'w-2.5 bg-slate-700 hover:bg-slate-500'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
