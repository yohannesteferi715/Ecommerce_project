import React from 'react';
import { Card } from '@/components/ui/Card';

export const ProductCardSkeleton: React.FC = () => {
  return (
    <Card className="flex flex-col h-full animate-pulse border-gray-200">
      <div className="aspect-square w-full bg-gray-200" />
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div className="space-y-2">
          <div className="h-4 bg-gray-200 rounded w-3/4" />
          <div className="h-3 bg-gray-200 rounded w-1/3" />
        </div>
        <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
          <div className="h-5 bg-gray-200 rounded w-1/3" />
          <div className="h-3 bg-gray-200 rounded w-1/4" />
        </div>
      </div>
    </Card>
  );
};
