'use client';

import '@/i18n/config';

export default function I18nProvider({ children }: { children: React.ReactNode }) {
  // i18next 初始化是同步的，直接渲染
  return <>{children}</>;
}