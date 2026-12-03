'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AuthProvider, useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, Disc3 } from 'lucide-react';
import { Auth } from '@supabase/auth-ui-react';
import { ThemeSupa } from '@supabase/auth-ui-shared';

function LoginContent() {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user) {
      router.push('/');
    }
  }, [user, router]);

  return (
    <div className="h-full flex items-center justify-center p-4" style={{ background: 'var(--bg-base)' }}>
      <div className="w-full max-w-sm">
        <button
          onClick={() => router.push('/')}
          className="flex items-center gap-1 text-xs mb-6 hover:brightness-125 transition-all"
          style={{ color: 'var(--text-muted)' }}
        >
          <ArrowLeft size={14} />
          返回地图
        </button>

        <div className="text-center mb-8">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{
              background: 'var(--gradient-glow)',
              boxShadow: '0 0 24px rgba(212,184,134,0.2)',
            }}
          >
            <Disc3 className="w-7 h-7 text-[#1a1512]" />
          </div>
          <h1
            className="text-xl font-semibold font-display"
            style={{ color: 'var(--text-primary)' }}
          >
            Eason歌词足迹地图
          </h1>
          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
            登录后即可点亮足迹，收藏听歌故事
          </p>
        </div>

        <div
          className="rounded-2xl p-6"
          style={{
            background: 'var(--glass-bg)',
            border: '1px solid var(--glass-border)',
            backdropFilter: 'blur(16px)',
          }}
        >
          <Auth
            supabaseClient={supabase}
            appearance={{
              theme: ThemeSupa,
              variables: {
                default: {
                  colors: {
                    brand: '#d4b886',
                    brandAccent: '#e8d4a8',
                    brandButtonText: '#1a1512',
                    defaultButtonBackground: 'rgba(45,38,33,0.85)',
                    defaultButtonBackgroundHover: 'rgba(55,48,43,0.9)',
                    inputBackground: 'rgba(26,21,18,0.6)',
                    inputBorder: 'rgba(212,184,134,0.15)',
                    inputBorderFocus: '#d4b886',
                    inputText: '#ece3d3',
                  },
                  fonts: {
                    bodyFontFamily: 'system-ui, -apple-system, sans-serif',
                    buttonFontFamily: 'system-ui, -apple-system, sans-serif',
                    inputFontFamily: 'system-ui, -apple-system, sans-serif',
                  },
                },
              },
              className: {
                container: 'auth-container',
                button: 'auth-button',
                input: 'auth-input',
              },
            }}
            providers={['google']}
            providerScopes={{ google: 'email profile' }}
            redirectTo={typeof window !== 'undefined' ? `${window.location.origin}/` : '/'}
            onlyThirdPartyProviders={false}
            magicLink={false}
          />
        </div>

        <p
          className="text-[10px] text-center mt-6 leading-relaxed"
          style={{ color: 'var(--text-muted)' }}
        >
          登录即表示你同意我们的服务条款
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <LoginContent />
    </AuthProvider>
  );
}