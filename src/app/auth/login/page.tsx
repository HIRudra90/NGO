// @ts-nocheck
'use client';
import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Loader2, Store, Building2, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import toast from 'react-hot-toast';
import AuthBrandPanel from '@/components/auth/AuthBrandPanel';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const role = searchParams.get('role') === 'ngo' ? 'ngo' : 'donor';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const supabase = createClient();

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from('profiles').select('role').eq('id', user.id).single();
      if (profile?.role) {
        toast.success('Welcome back!');
        router.push(`/${profile.role}/dashboard`);
        return;
      }
      toast.error("Your account needs to finish setup — let's complete your registration.");
      router.push('/auth/register?resume=1');
      return;
    }
    setLoading(false);
  }

  async function handleGoogleLogin() {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) toast.error(error.message);
  }

  return (
    <div className="flex-1 flex items-center justify-center px-6 sm:px-12 py-12 bg-white">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        {/* Role context — carried into the Sign Up link, switchable */}
        <div className="inline-flex items-center gap-1 bg-gray-100 rounded-full p-1 mb-8">
          {[
            { val: 'donor', label: 'Donor', icon: Store, href: '/auth/login?role=donor' },
            { val: 'ngo', label: 'NGO', icon: Building2, href: '/auth/login?role=ngo' },
            { val: 'admin', label: 'Admin', icon: ShieldCheck, href: '/admin/login' },
          ].map(r => (
            <Link
              key={r.val}
              href={r.href}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                role === r.val ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <r.icon className="w-3.5 h-3.5" /> {r.label}
            </Link>
          ))}
        </div>

        <h1 className="text-3xl font-bold text-gray-900 mb-1.5">Login</h1>
        <p className="text-gray-400 text-sm mb-8">
          Sign in as a {role === 'donor' ? 'donor' : 'NGO'} to continue
        </p>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="border-b border-gray-200 focus-within:border-gray-900 transition-colors pb-2">
            <input
              type="email"
              className="w-full text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
              placeholder="Email Address"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="border-b border-gray-200 focus-within:border-gray-900 transition-colors pb-2 relative">
            <input
              type={showPw ? 'text' : 'password'}
              className="w-full text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none pr-8"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPw(!showPw)}
              className="absolute right-0 top-0 text-gray-400 hover:text-gray-600"
            >
              {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2 text-gray-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={e => setRemember(e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
              />
              Remember Me
            </label>
            <Link href="/auth/forgot-password" className="text-gold-600 font-medium hover:underline">
              Forgot Password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center justify-center"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Login'}
          </button>
        </form>

        <div className="flex items-center gap-3 my-6">
          <div className="flex-1 h-px bg-gray-200" />
          <span className="text-xs text-gray-400">OR</span>
          <div className="flex-1 h-px bg-gray-200" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H1.83v2.84C3.65 20.53 7.49 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H1.83A10.96 10.96 0 0 0 1 12c0 1.77.42 3.45 1.83 4.93l4.01-2.84z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.49 1 3.65 3.47 1.83 7.07l4.01 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
          </svg>
          Continue with Google
        </button>

        <p className="text-center text-sm text-gray-500 mt-8">
          Don&apos;t have an account?{' '}
          <Link href={`/auth/register?role=${role}`} className="text-gold-600 font-semibold hover:underline">
            Sign Up
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex">
      <Suspense>
        <LoginForm />
      </Suspense>
      <AuthBrandPanel />
    </div>
  );
}
