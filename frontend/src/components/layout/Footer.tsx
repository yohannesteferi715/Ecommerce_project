import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  ShieldCheck,
  Truck,
  RefreshCw,
  Headphones,
  ChevronDown,
  Mail,
  Phone,
  MapPin,
  Lock,
} from 'lucide-react';
import { useGetStoreBrandingQuery } from '@/services/catalogApi';
import { EthiopianFlag } from './Navbar';

interface FooterSection {
  id: string;
  title: string;
  links: Array<{
    label: string;
    href: string;
    badge?: string;
  }>;
}

export const Footer: React.FC = () => {
  const { data: branding } = useGetStoreBrandingQuery();
  const [logoLoadError, setLogoLoadError] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});

  const storeName = branding?.name || 'YoShop';
  const logoUrl =
    branding?.logo_url ||
    'https://res.cloudinary.com/dheg0kjs0/image/upload/c_fit,h_80,q_auto,f_auto/v1793347785/YoShop_Purple_Shopping_Logo.png';

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const sections: FooterSection[] = [
    {
      id: 'shop',
      title: 'Shop Navigation',
      links: [
        { label: 'All Products', href: '/products' },
        { label: 'Categories', href: '/products' },
        { label: 'New Arrivals', href: '/products?ordering=-created_at', badge: 'New' },
        { label: 'Best Sellers', href: '/products?ordering=-sales_count', badge: 'Hot' },
        { label: 'Special Deals', href: '/products?on_sale=true' },
      ],
    },
    {
      id: 'support',
      title: 'Contact & Support',
      links: [
        { label: 'AI Support Assistant', href: '/assistant', badge: 'AI' },
        { label: 'Contact Us', href: '/contact' },
        { label: 'Customer Support', href: '/support' },
        { label: 'FAQs', href: '/faq' },
        { label: 'Order Tracking', href: '/orders' },
        { label: 'My Account', href: '/account' },
      ],
    },
    {
      id: 'shipping-returns',
      title: 'Shipping & Returns',
      links: [
        { label: 'Shipping Policy', href: '/shipping' },
        { label: 'Returns and Refunds', href: '/returns' },
        { label: 'Addis Ababa Express', href: '/shipping' },
        { label: 'Regional Delivery', href: '/shipping' },
      ],
    },
    {
      id: 'legal',
      title: 'Legal Information',
      links: [
        { label: 'Privacy Policy', href: '/privacy' },
        { label: 'Terms and Conditions', href: '/terms' },
        { label: 'Buyer Protection', href: '/returns' },
        { label: 'Security & Verification', href: '/privacy' },
      ],
    },
  ];

  const paymentMethods = [
    { name: 'Telebirr', color: 'text-amber-400 bg-amber-950/40 border-amber-800/60' },
    { name: 'CBE Birr', color: 'text-purple-300 bg-purple-950/40 border-purple-800/60' },
    { name: 'Chapa', color: 'text-emerald-400 bg-emerald-950/40 border-emerald-800/60' },
    { name: 'Cards (Visa/MC)', color: 'text-blue-300 bg-blue-950/40 border-blue-800/60' },
    { name: 'Cash on Delivery', color: 'text-slate-300 bg-slate-900 border-slate-700/60' },
  ];

  return (
    <footer className="bg-slate-950 text-slate-400 border-t border-slate-800/90 mt-auto overflow-hidden">
      {/* =========================================================================
          TOP SERVICE HIGHLIGHTS / TRUST PILLARS
          ========================================================================= */}
      <div className="border-b border-slate-800/90 bg-slate-900/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {/* Delivery */}
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-brand-950/60 border border-brand-800/50 text-brand-400 flex items-center justify-center shrink-0 shadow-xs">
                <Truck className="w-5 h-5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-semibold text-slate-100">
                  Fast Nationwide Delivery
                </h4>
                <p className="text-xs text-slate-400">
                  24–48h in Addis Ababa & regional express
                </p>
              </div>
            </div>

            {/* Payment */}
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-emerald-950/60 border border-emerald-800/50 text-emerald-400 flex items-center justify-center shrink-0 shadow-xs">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-semibold text-slate-100">
                  Verified Chapa Payments
                </h4>
                <p className="text-xs text-slate-400">
                  Telebirr, CBE Birr & bank-grade 256-bit SSL
                </p>
              </div>
            </div>

            {/* Returns */}
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-amber-950/60 border border-amber-800/50 text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-semibold text-slate-100">
                  7-Day Hassle-Free Returns
                </h4>
                <p className="text-xs text-slate-400">
                  Easy door-to-door return and full refunds
                </p>
              </div>
            </div>

            {/* Support */}
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-purple-950/60 border border-purple-800/50 text-purple-400 flex items-center justify-center shrink-0 shadow-xs">
                <Headphones className="w-5 h-5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-semibold text-slate-100">
                  Dedicated Customer Care
                </h4>
                <p className="text-xs text-slate-400">
                  Live phone & Telegram support Mon–Sat
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          MAIN MULTI-COLUMN FOOTER
          ========================================================================= */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* 1. BRAND INFORMATION (Prominent First Column - 4 cols on desktop) */}
          <div className="lg:col-span-4 space-y-5">
            {/* Logo / Brand Name */}
            <Link
              to="/"
              className="inline-flex items-center gap-3 group focus:outline-none focus:ring-2 focus:ring-brand-500 rounded-lg"
              aria-label={`${storeName} Home`}
            >
              {!logoLoadError ? (
                <img
                  src={logoUrl}
                  alt={storeName}
                  onError={() => setLogoLoadError(true)}
                  className="h-8 sm:h-9 w-auto max-w-[155px] object-contain brightness-110"
                  loading="lazy"
                />
              ) : (
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-700 via-brand-600 to-indigo-500 text-white flex items-center justify-center shadow-xs">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <span className="font-extrabold text-xl tracking-tight text-white">
                    Yo<span className="text-brand-400">Shop</span>
                  </span>
                </div>
              )}

              {/* Ethiopian Flag & ET Country Badge */}
              <div
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-[11px] font-semibold text-slate-300 shadow-2xs select-none"
                title="Ethiopia (ET)"
              >
                <EthiopianFlag className="w-4 h-2.5 rounded-xs overflow-hidden flex-shrink-0" />
                <span className="font-bold text-slate-200">ET</span>
              </div>
            </Link>

            {/* Concise Brand Description */}
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Ethiopia's premier online marketplace. Connecting shoppers across the nation with authentic fashion, verified electronics, lifestyle goods, and premier local artisan creations.
            </p>

            {/* Quick Contact Indicators */}
            <div className="space-y-2 pt-1 text-xs">
              <a
                href="mailto:support@yoshop.et"
                className="flex items-center gap-2.5 text-slate-400 hover:text-white transition-colors group"
              >
                <Mail className="w-4 h-4 text-brand-400 shrink-0 group-hover:text-brand-300" />
                <span>support@yoshop.et</span>
              </a>

              <a
                href="tel:+251911000000"
                className="flex items-center gap-2.5 text-slate-400 hover:text-white transition-colors group min-w-0"
              >
                <Phone className="w-4 h-4 text-brand-400 shrink-0 group-hover:text-brand-300" />
                <span className="min-w-0 break-words">+251 911 000 000 / +251 116 000 000</span>
              </a>

              <div className="flex items-center gap-2.5 text-slate-400">
                <MapPin className="w-4 h-4 text-brand-400 shrink-0" />
                <span>Bole Subcity, Addis Ababa, Ethiopia</span>
              </div>
            </div>

            {/* Secure Checkout Pill */}
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-[11px] font-medium text-slate-300">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span>256-Bit SSL Encrypted & PCI-DSS Compliant</span>
              </div>
            </div>
          </div>

          {/* 2. NAVIGATION COLUMNS (8 cols on desktop: Shop, Support, Shipping, Legal) */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {sections.map((section) => {
              const isExpanded = Boolean(expandedSections[section.id]);
              return (
                <div
                  key={section.id}
                  className="border-b border-slate-800/80 sm:border-b-0 pb-4 sm:pb-0"
                >
                  {/* Column Header (Button on mobile for accordion, static on tablet/desktop) */}
                  <button
                    type="button"
                    onClick={() => toggleSection(section.id)}
                    className="w-full sm:w-auto flex items-center justify-between py-2.5 sm:py-0 text-left sm:cursor-default focus:outline-none focus:ring-2 focus:ring-brand-500 rounded-md"
                    aria-expanded={isExpanded}
                  >
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-100">
                      {section.title}
                    </h3>
                    {/* Accordion Chevron Icon (Mobile Only) */}
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 sm:hidden transition-transform duration-200 ${
                        isExpanded ? 'rotate-180 text-brand-400' : ''
                      }`}
                    />
                  </button>

                  {/* Navigation Links List */}
                  <ul
                    className={`mt-2 sm:mt-4 space-y-1.5 sm:space-y-2.5 transition-all duration-200 ${
                      isExpanded ? 'block' : 'hidden sm:block'
                    }`}
                  >
                    {section.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          to={link.href}
                          className="group inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-all duration-200 py-1 sm:py-0.5"
                        >
                          <span className="group-hover:translate-x-0.5 transition-transform duration-200">
                            {link.label}
                          </span>
                          {link.badge && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-brand-900/60 text-brand-300 border border-brand-700/50 leading-none">
                              {link.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* =========================================================================
          COPYRIGHT & PAYMENT CHANNELS SUB-FOOTER
          ========================================================================= */}
      <div className="border-t border-slate-800/80 bg-slate-950/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 sm:pb-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
            {/* Copyright */}
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>&copy; 2026 {storeName}. All rights reserved.</span>
              <span className="hidden sm:inline text-slate-700">•</span>
              <span className="hidden sm:inline text-slate-500">Addis Ababa, Ethiopia</span>
            </div>

            {/* Payment Method Badges */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-[11px] font-medium text-slate-500 mr-1 hidden sm:inline select-none">
                Accepted Payments:
              </span>
              {paymentMethods.map((pm) => (
                <span
                  key={pm.name}
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border shadow-2xs select-none ${pm.color}`}
                >
                  {pm.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
