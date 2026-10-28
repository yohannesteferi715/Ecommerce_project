import React from 'react';
import { useAppSelector } from '@/store/hooks';
import { selectCurrentUser } from '@/store/slices/authSlice';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { User, Mail, Shield } from 'lucide-react';

export const AccountPlaceholderPage: React.FC = () => {
  const user = useAppSelector(selectCurrentUser);

  return (
    <div className="max-w-2xl mx-auto py-6">
      <Card>
        <CardHeader>
          <h2 className="text-xl font-bold text-gray-900">Account Overview</h2>
          <p className="text-sm text-gray-500">Your profile details</p>
        </CardHeader>
        <CardBody className="space-y-4">
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            <User className="w-5 h-5 text-brand-600" />
            <div>
              <p className="text-xs text-gray-500">Full Name</p>
              <p className="font-semibold text-gray-800">{user?.full_name || 'N/A'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            <Mail className="w-5 h-5 text-brand-600" />
            <div>
              <p className="text-xs text-gray-500">Email Address</p>
              <p className="font-semibold text-gray-800">{user?.email || 'N/A'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
            <Shield className="w-5 h-5 text-green-600" />
            <div>
              <p className="text-xs text-green-700">Account Status</p>
              <p className="font-semibold text-green-800">Active & Authenticated</p>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
};
