'use client';

import React, { createContext, useContext } from 'react';
import type { BusinessContactConfig } from '@/lib/config/business-contact';

const defaultConfig: BusinessContactConfig = {
  businessName: 'JavaL Light & Plug Concept',
  email: null,
  phone: null,
  whatsapp: null,
  telegram: null,
  siteUrl: 'http://localhost:3000',
  businessAddress: null,
  businessHours: 'Mon – Sat: 8:00 AM – 6:00 PM',
};

const BusinessContactContext = createContext<BusinessContactConfig>(defaultConfig);

export function BusinessContactProvider({
  config,
  children,
}: {
  config: BusinessContactConfig;
  children: React.ReactNode;
}) {
  return (
    <BusinessContactContext.Provider value={config}>{children}</BusinessContactContext.Provider>
  );
}

export function useBusinessContact(): BusinessContactConfig {
  return useContext(BusinessContactContext);
}
