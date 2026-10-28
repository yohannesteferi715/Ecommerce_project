import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Package, ShieldCheck, Zap } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';

export const HomePage: React.FC = () => {
  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-900 rounded-2xl text-white px-6 py-16 sm:px-12 sm:py-20 shadow-lg relative overflow-hidden">
        <div className="max-w-2xl relative z-10">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/20 text-white backdrop-blur-sm mb-4">
            <Zap className="w-3.5 h-3.5" /> High Performance E-Commerce
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Discover Quality Products, Crafted for You.
          </h1>
          <p className="mt-4 text-base sm:text-lg text-brand-100 max-w-xl">
            Explore curated categories, verified product variants, and seamless transactional checkout backed by our robust Django REST API.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link to="/products">
              <Button
                variant="secondary"
                size="lg"
                className="font-semibold text-brand-700 hover:text-brand-800"
              >
                Browse Catalog <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Feature Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="hover:shadow-md transition-shadow">
          <CardBody className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-gray-900">
              Real-Time Inventory
            </h3>
            <p className="text-sm text-gray-600">
              Live stock indicators and variant-specific pricing directly verified against authoritative backend records.
            </p>
          </CardBody>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardBody className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-green-50 text-green-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-gray-900">
              Transactional Checkout
            </h3>
            <p className="text-sm text-gray-600">
              Durable idempotency keys and atomic cart-to-order transitions protect your orders from duplicate submissions.
            </p>
          </CardBody>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardBody className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="font-semibold text-lg text-gray-900">
              Strict Architecture
            </h3>
            <p className="text-sm text-gray-600">
              Engineered with React, TypeScript, Redux Toolkit, and RTK Query with comprehensive error boundaries.
            </p>
          </CardBody>
        </Card>
      </section>
    </div>
  );
};
