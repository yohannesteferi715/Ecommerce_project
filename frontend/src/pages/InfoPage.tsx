import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  Shield,
  FileText,
  Truck,
  RotateCcw,
  HelpCircle,
  Mail,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  ChevronDown,
  Send,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EthiopianFlag } from '@/components/layout/Navbar';

export type InfoTab =
  | 'privacy'
  | 'terms'
  | 'shipping'
  | 'returns'
  | 'faq'
  | 'contact'
  | 'support';

interface InfoPageProps {
  initialTab?: InfoTab;
}

export const InfoPage: React.FC<InfoPageProps> = ({ initialTab = 'privacy' }) => {
  const location = useLocation();

  // Determine active tab from URL path (e.g. /privacy -> 'privacy') or prop
  const getTabFromPath = (): InfoTab => {
    const path = location.pathname.replace(/^\//, '').toLowerCase();
    if (
      path === 'privacy' ||
      path === 'terms' ||
      path === 'shipping' ||
      path === 'returns' ||
      path === 'faq' ||
      path === 'contact' ||
      path === 'support'
    ) {
      return path as InfoTab;
    }
    return initialTab;
  };

  const [activeTab, setActiveTab] = useState<InfoTab>(getTabFromPath());
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });

  useEffect(() => {
    setActiveTab(getTabFromPath());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.pathname]);

  const tabs = [
    { id: 'privacy', label: 'Privacy Policy', icon: Shield },
    { id: 'terms', label: 'Terms & Conditions', icon: FileText },
    { id: 'shipping', label: 'Shipping Policy', icon: Truck },
    { id: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
    { id: 'faq', label: 'FAQs', icon: HelpCircle },
    { id: 'contact', label: 'Contact Us', icon: Mail },
  ];

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.message) return;
    setContactSubmitted(true);
    setTimeout(() => {
      setContactSubmitted(false);
      setContactForm({ name: '', email: '', subject: '', message: '' });
    }, 5000);
  };

  const faqs = [
    {
      q: 'How do I pay with Telebirr or CBE Birr on YoShop?',
      a: 'During checkout, choose "Chapa Payment (Telebirr, CBE Birr, Cards)" as your payment method. You will be redirected to the secure Chapa checkout portal where you can enter your Telebirr phone number (or CBE Birr details) and confirm payment via SMS OTP. Once verified, your order is automatically confirmed and scheduled for fulfillment.',
    },
    {
      q: 'What are the delivery times across Ethiopia?',
      a: 'For orders within Addis Ababa, standard delivery is completed within 24 to 48 hours. Express same-day delivery is available for orders placed before 11:00 AM. For regional deliveries (Hawassa, Bahir Dar, Dire Dawa, Adama, Mekelle, Gondar), shipments typically take 3 to 5 business days via regional delivery partners.',
    },
    {
      q: 'How can I track my order status?',
      a: 'You can monitor your order in real-time by visiting your "My Orders" page after logging in. Each order shows live updates: Unpaid → Pending Confirmation → Confirmed → Shipped → Delivered. You will also receive SMS and email receipts upon payment verification.',
    },
    {
      q: 'Can I cancel an order or request a refund?',
      a: 'Yes. You can cancel pending or unpaid orders with a single click in your Order Details screen. For paid orders, cancellations requested before dispatch are refunded in full. After delivery, we offer a 7-day hassle-free return window for items in original condition and packaging.',
    },
    {
      q: 'Are all products authentic and warranty-covered?',
      a: 'Absolutely. YoShop strictly partners with verified Ethiopian distributors, licensed electronics retailers, and genuine artisan creators. Electronics and appliances come with manufacturer warranties, and cultural apparel is handwoven with authentic Ethiopian cotton.',
    },
    {
      q: 'Is Cash on Delivery (COD) supported?',
      a: 'Yes. Cash on Delivery is currently supported for all delivery addresses within Addis Ababa city limits. For regional cities, electronic payments via Chapa (Telebirr, CBE Birr, Awash Birr, or Bank Card) are required.',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto py-4 sm:py-8 space-y-8">
      {/* Page Header */}
      <div className="text-center space-y-2">
        <Badge variant="info" size="md">
          Customer Resources & Legal Center
        </Badge>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
          Help & Information Center
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
          Everything you need to know about shopping on YoShop: policies, shipping, returns, customer support, and consumer protections.
        </p>
      </div>

      {/* Navigation Pills */}
      <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-slate-200 dark:border-slate-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id || (tab.id === 'contact' && activeTab === 'support');
          return (
            <Link
              key={tab.id}
              to={`/${tab.id}`}
              className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 ${
                isActive
                  ? 'bg-brand-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs p-4 sm:p-6 lg:p-10">
        {/* =========================================================================
            PRIVACY POLICY
            ========================================================================= */}
        {activeTab === 'privacy' && (
          <div className="space-y-6 text-slate-700 dark:text-slate-300">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Privacy Policy</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Last updated: January 2026 • Compliant with Ethiopian Digital Commerce Guidelines
              </p>
            </div>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">1. Information We Collect</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                When you create an account, place an order, or browse YoShop, we collect information necessary to process transactions and fulfill deliveries:
              </p>
              <ul className="list-disc list-inside text-sm text-slate-600 dark:text-slate-300 space-y-1 pl-2">
                <li>Personal identifiers: Full name, phone number, and email address.</li>
                <li>Delivery information: Street address, subcity, city, and delivery instructions.</li>
                <li>Order history and checkout preferences.</li>
                <li>Device and browsing telemetry to safeguard against fraudulent transactions.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">2. Payment Security & Encryption</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                YoShop does not store full credit card numbers, debit card PINs, or mobile money credentials on our servers. All online transactions are processed through Chapa API v2 using 256-bit SSL encryption and strict PCI-DSS compliance standards.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">3. How We Use Your Information</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Your data is used solely to provide and improve your shopping experience:
              </p>
              <ul className="list-disc list-inside text-sm text-slate-600 dark:text-slate-300 space-y-1 pl-2">
                <li>Fulfilling customer orders and coordinating dispatch with delivery riders.</li>
                <li>Sending SMS/email order verification notices and shipping updates.</li>
                <li>Preventing unauthorized account access, identity theft, and duplicate billing.</li>
                <li>We do not sell, rent, or trade your personal information to third-party marketers.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">4. Your Rights & Data Requests</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                You have the right to inspect, update, or request the deletion of your account and personal data at any time. For privacy inquiries, contact our Data Protection Officer at{' '}
                <a href="mailto:privacy@yoshop.et" className="text-brand-600 font-semibold hover:underline">
                  privacy@yoshop.et
                </a>.
              </p>
            </section>
          </div>
        )}

        {/* =========================================================================
            TERMS & CONDITIONS
            ========================================================================= */}
        {activeTab === 'terms' && (
          <div className="space-y-6 text-slate-700 dark:text-slate-300">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Terms and Conditions</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Effective: January 2026 • Governing Laws of the Federal Democratic Republic of Ethiopia
              </p>
            </div>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">1. Acceptance of Terms</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                By accessing or using the YoShop platform, registering an account, or placing an order, you agree to be bound by these Terms and Conditions. If you do not agree, please do not use the service.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">2. Customer Accounts & Responsibilities</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                You are responsible for maintaining the confidentiality of your account credentials, passwords, and two-factor tokens. You agree to provide accurate, up-to-date shipping and contact details for reliable fulfillment.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">3. Pricing & Currency</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                All prices on YoShop are listed in Ethiopian Birr (ETB) and inclusive of applicable value-added taxes unless stated otherwise. In the rare event of a pricing or inventory discrepancy, YoShop reserves the right to notify the customer and cancel or adjust the affected order before dispatch.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">4. Order Fulfillment & Delivery</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Orders are fulfilled upon payment verification (for online payments) or order confirmation (for approved Cash on Delivery). Risk of loss transfers to the customer upon delivery confirmation by our courier.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">5. Governing Jurisdiction</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                These terms shall be governed by and construed in accordance with the laws of Ethiopia. Any disputes shall be subject to the exclusive jurisdiction of the competent courts in Addis Ababa, Ethiopia.
              </p>
            </section>
          </div>
        )}

        {/* =========================================================================
            SHIPPING POLICY
            ========================================================================= */}
        {activeTab === 'shipping' && (
          <div className="space-y-6 text-slate-700 dark:text-slate-300">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Shipping & Delivery Policy</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Fast, reliable delivery direct to your doorstep across Addis Ababa and all major regional cities.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-purple-50/50 border border-purple-100 space-y-2">
                <div className="flex items-center gap-2 text-brand-700 font-bold text-sm">
                  <Truck className="w-4 h-4" />
                  <span>Addis Ababa Delivery</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>Standard:</strong> 24 to 48 hours for standard orders.<br />
                  <strong>Express:</strong> Same-day dispatch for orders confirmed before 11:00 AM.<br />
                  <strong>Fee:</strong> Flat 100 ETB for orders under 2,000 ETB; Free for orders above 2,000 ETB.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-100 space-y-2">
                <div className="flex items-center gap-2 text-amber-800 font-bold text-sm">
                  <MapPin className="w-4 h-4" />
                  <span>Regional Cities</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  <strong>Coverage:</strong> Hawassa, Bahir Dar, Dire Dawa, Adama, Mekelle, Gondar, Jimma.<br />
                  <strong>Timeline:</strong> 3 to 5 business days.<br />
                  <strong>Fee:</strong> Calculated dynamically by package weight during checkout.
                </p>
              </div>
            </div>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Real-Time Order Tracking</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Every order placed on YoShop receives a unique tracking number (e.g., <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-xs text-slate-800">ORD-2026-XXXX</code>). You can check the fulfillment status on your{' '}
                <Link to="/orders" className="text-brand-600 font-semibold hover:underline">
                  My Orders page
                </Link>{' '}
                anytime.
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Delivery Inspection</h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Customers are encouraged to inspect packages upon arrival before signing. If an item arrives damaged or incomplete, notify the delivery agent immediately or contact support within 24 hours.
              </p>
            </section>
          </div>
        )}

        {/* =========================================================================
            RETURNS & REFUNDS
            ========================================================================= */}
        {activeTab === 'returns' && (
          <div className="space-y-6 text-slate-700 dark:text-slate-300">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Returns & Refund Policy</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                7-day buyer protection guarantee with simple refunds to Telebirr, CBE Birr, or your card.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <span className="text-2xl font-black text-brand-600">7 Days</span>
                <p className="text-xs font-semibold text-slate-800">Return Window</p>
                <p className="text-[11px] text-slate-500">From the date of physical delivery</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <span className="text-2xl font-black text-emerald-600">100%</span>
                <p className="text-xs font-semibold text-slate-800">Refund Guarantee</p>
                <p className="text-[11px] text-slate-500">For defective or mismatched items</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <span className="text-2xl font-black text-amber-600">3-5 Days</span>
                <p className="text-xs font-semibold text-slate-800">Refund Processing</p>
                <p className="text-[11px] text-slate-500">Direct to your original payment channel</p>
              </div>
            </div>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Eligible Conditions for Return</h3>
              <ul className="list-disc list-inside text-sm text-slate-600 dark:text-slate-300 space-y-1 pl-2">
                <li>Item must be unused, unwashed, and in its original packaging with all tags attached.</li>
                <li>Electronics must have all accessories, cables, documentation, and warranty cards intact.</li>
                <li>Perishable food items, intimate apparel, and customized products are non-returnable unless defective on arrival.</li>
              </ul>
            </section>

            <section className="space-y-2">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">How to Initiate a Return</h3>
              <ol className="list-decimal list-inside text-sm text-slate-600 space-y-1.5 pl-2">
                <li>Navigate to your <Link to="/orders" className="text-brand-600 font-semibold hover:underline">Order History</Link> and select the order.</li>
                <li>Contact customer support via email at <code className="bg-slate-100 px-1 py-0.5 rounded text-xs">support@yoshop.et</code> or phone at <code className="bg-slate-100 px-1 py-0.5 rounded text-xs">+251 911 000 000</code>.</li>
                <li>Provide your order number and photo evidence if the item is damaged or incorrect.</li>
                <li>Our courier will collect the item at your door in Addis Ababa or provide regional drop-off instructions.</li>
              </ol>
            </section>
          </div>
        )}

        {/* =========================================================================
            FAQS
            ========================================================================= */}
        {activeTab === 'faq' && (
          <div className="space-y-6">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Frequently Asked Questions</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Quick answers to the most common questions regarding shopping, delivery, and payments.
              </p>
            </div>

            <div className="space-y-3">
              {faqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={faq.q}
                    className="border border-slate-200/90 dark:border-slate-700 rounded-xl overflow-hidden transition-all duration-200"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full py-3.5 sm:py-4 px-4 sm:px-5 text-left flex items-center justify-between gap-4 bg-slate-50/60 dark:bg-slate-800/60 hover:bg-slate-100/70 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500"
                      aria-expanded={isOpen}
                    >
                      <span className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                        {faq.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-brand-600 dark:text-brand-400' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 sm:px-5 py-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* =========================================================================
            CONTACT US & CUSTOMER SUPPORT
            ========================================================================= */}
        {(activeTab === 'contact' || activeTab === 'support') && (
          <div className="space-y-8">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Contact & Customer Support</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Our Addis Ababa-based team is available Monday to Saturday to assist you with orders, payments, and product inquiries.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Contact Details Card */}
              <div className="lg:col-span-1 space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-sm">
                  <div className="flex items-start gap-3 min-w-0">
                    <Mail className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">Customer Support</p>
                      <a href="mailto:support@yoshop.et" className="text-brand-600 dark:text-brand-400 hover:underline text-xs break-all">
                        support@yoshop.et
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Phone className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900">Phone & Telegram</p>
                      <p className="text-xs text-slate-600">+251 911 000 000</p>
                      <p className="text-xs text-slate-600">+251 116 000 000</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900">Headquarters</p>
                      <p className="text-xs text-slate-600">
                        Bole Subcity, Cameroon Street<br />
                        Addis Ababa, Ethiopia
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Clock className="w-5 h-5 text-brand-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-900">Support Hours</p>
                      <p className="text-xs text-slate-600">
                        Mon – Fri: 8:30 AM – 7:00 PM<br />
                        Saturday: 9:00 AM – 4:00 PM<br />
                        Sunday: Closed
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-purple-50 border border-purple-100 text-xs text-purple-900 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <EthiopianFlag className="w-4 h-3 rounded-xs" />
                    <span>Nationwide Coverage</span>
                  </p>
                  <p className="text-[11px] text-purple-800">
                    Serving all 10 subcities of Addis Ababa and regional commercial centers across Ethiopia.
                  </p>
                </div>
              </div>

              {/* Message Form */}
              <div className="lg:col-span-2">
                <Card className="border-slate-200">
                  <CardHeader>
                    <h3 className="text-base font-bold text-slate-900">Send Us a Direct Message</h3>
                    <p className="text-xs text-slate-500">We typically reply within 2 to 4 business hours.</p>
                  </CardHeader>
                  <CardBody>
                    {contactSubmitted ? (
                      <div className="p-6 text-center space-y-3 bg-emerald-50 rounded-xl border border-emerald-200">
                        <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                        <h4 className="text-lg font-bold text-emerald-950">Message Sent Successfully!</h4>
                        <p className="text-xs text-emerald-800 max-w-sm mx-auto">
                          Thank you for contacting YoShop support. A representative will review your message and reply via email or phone shortly.
                        </p>
                      </div>
                    ) : (
                      <form onSubmit={handleContactSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Your Name <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={contactForm.name}
                              onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                              placeholder="e.g. Abebe Bikila"
                              className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Email Address <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="email"
                              required
                              value={contactForm.email}
                              onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                              placeholder="e.g. abebe@gmail.com"
                              className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Subject / Topic
                          </label>
                          <input
                            type="text"
                            value={contactForm.subject}
                            onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                            placeholder="e.g. Question regarding Order #ORD-2026-..."
                            className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Message Details <span className="text-red-500">*</span>
                          </label>
                          <textarea
                            required
                            rows={4}
                            value={contactForm.message}
                            onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                            placeholder="Describe how we can assist you..."
                            className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none"
                          />
                        </div>

                        <Button type="submit" variant="primary" className="w-full sm:w-auto">
                          <Send className="w-4 h-4 mr-2" />
                          <span>Send Customer Message</span>
                        </Button>
                      </form>
                    )}
                  </CardBody>
                </Card>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
