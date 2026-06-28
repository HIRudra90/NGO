// @ts-nocheck
'use client';
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { Store, Building2, Loader2, MapPin } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import toast from 'react-hot-toast';
import AuthBrandPanel from '@/components/auth/AuthBrandPanel';

const LocationPicker = dynamic(() => import('@/components/map/LocationPicker'), { ssr: false });

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-500 mb-1.5">{label}</label>
      {children}
    </div>
  );
}

const underlineInput =
  'w-full border-b border-gray-200 focus-within:border-gray-900 pb-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none transition-colors bg-transparent';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultRole = searchParams.get('role') || 'donor';

  const [role, setRole] = useState<'donor' | 'ngo'>(defaultRole as 'donor' | 'ngo');
  const [loading, setLoading] = useState(false);
  const [resuming, setResuming] = useState(false);
  const [ngoLocation, setNgoLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);

  const [form, setForm] = useState({
    email: '', password: '', full_name: '', phone: '',
    org_name: '', org_type: 'restaurant', registration_no: '',
    address: '', contact_person: '',
  });

  // Resuming a failed registration is only trusted when the login/callback flow just
  // redirected here with `resume=1` right after a fresh sign-in — never from an ambient
  // session alone, so opening this URL never hands over a previous user's account without
  // them actually logging in (e.g. on a shared computer with a lingering session).
  useEffect(() => {
    if (searchParams.get('resume') !== '1') return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user?.email) {
        setForm(f => ({ ...f, email: user.email!, full_name: f.full_name || user.user_metadata?.full_name || '' }));
        setResuming(true);
      }
    });
  }, [searchParams]);

  const update = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }));

  function handleNgoLocationSelect(loc: { lat: number; lng: number; address: string }) {
    setNgoLocation(loc);
    update('address', loc.address);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();

    if (role === 'ngo' && !ngoLocation) {
      toast.error('Please set your NGO location on the map so donors can find you.');
      return;
    }

    setLoading(true);
    const supabase = createClient();

    // If we already have a session for this exact email (e.g. the login page sent
    // someone here to finish a registration that failed partway through last time),
    // reuse it instead of calling signUp() again — re-signing-up an existing account
    // would just bounce them straight back to "account already exists".
    const { data: { user: existingUser } } = await supabase.auth.getUser();
    let userId: string;

    if (existingUser && existingUser.email?.toLowerCase() === form.email.trim().toLowerCase()) {
      userId = existingUser.id;
    } else {
      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
      });

      if (authError || !authData.user) {
        toast.error(authError?.message || 'Registration failed');
        setLoading(false);
        return;
      }

      // Supabase returns a user-shaped object even when the email is already registered
      // (an anti-enumeration measure), but that "user" was never actually created in
      // auth.users — inserting a profile against its id would fail a foreign key check.
      // An empty `identities` array is the documented way to detect this case.
      if (authData.user.identities && authData.user.identities.length === 0) {
        toast.error('An account with this email already exists. Please sign in instead.');
        setLoading(false);
        return;
      }

      userId = authData.user.id;
    }

    // 2. Create profile — upsert so a retry after a transient failure (same session,
    // same id) completes cleanly instead of hitting a duplicate-key error.
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: userId,
      role,
      full_name: form.full_name,
      phone: form.phone,
    }, { onConflict: 'id' });

    if (profileError) {
      toast.error('Profile creation failed: ' + profileError.message);
      setLoading(false);
      return;
    }

    // 3. Create donor or NGO record. The `user_id` column has no unique constraint in
    // the database, so `upsert(..., { onConflict: 'user_id' })` isn't usable here — check
    // for an existing row first (covers the same retry-after-partial-failure case) and
    // insert vs. update accordingly.
    if (role === 'donor') {
      const { data: existingDonor } = await supabase.from('donors').select('id').eq('user_id', userId).maybeSingle();
      const donorPayload = {
        org_name: form.org_name,
        org_type: form.org_type as 'restaurant',
        address: form.address,
      };
      const { error: donorError } = existingDonor
        ? await supabase.from('donors').update(donorPayload).eq('user_id', userId)
        : await supabase.from('donors').insert({ user_id: userId, ...donorPayload });
      if (donorError) {
        toast.error('Donor record creation failed: ' + donorError.message);
        setLoading(false);
        return;
      }
    } else {
      const { data: existingNgo } = await supabase.from('ngos').select('id').eq('user_id', userId).maybeSingle();
      const ngoPayload = {
        org_name: form.org_name,
        registration_no: form.registration_no || null,
        contact_person: form.contact_person || form.full_name,
        address: ngoLocation?.address || form.address,
        lat: ngoLocation?.lat ?? null,
        lng: ngoLocation?.lng ?? null,
      };
      const { error: ngoError } = existingNgo
        ? await supabase.from('ngos').update(ngoPayload).eq('user_id', userId)
        : await supabase.from('ngos').insert({ user_id: userId, ...ngoPayload });
      if (ngoError) {
        toast.error('NGO record creation failed: ' + ngoError.message);
        setLoading(false);
        return;
      }
    }

    toast.success('Account created! Redirecting...');

    // Best-effort — let the admin panel know a new donor/NGO signed up. Never block
    // navigation on this; admins simply won't see the feed entry if it fails.
    fetch('/api/admin/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: role === 'ngo' ? 'ngo_signup' : 'donor_signup',
        detail: `${role === 'ngo' ? 'New NGO' : 'New donor'} "${form.org_name}" signed up${role === 'ngo' ? ' — pending verification' : ''}.`,
      }),
    }).catch(() => {});

    router.push(`/${role}/dashboard`);
  }

  return (
    <div className="flex-1 h-screen overflow-hidden flex items-center justify-center px-6 sm:px-12 py-6 bg-white">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm"
      >
        {/* Role toggle */}
        <div className="inline-flex items-center gap-1 bg-gray-100 rounded-full p-1 mb-3">
          {[
            { val: 'donor', label: 'Donor', icon: Store },
            { val: 'ngo', label: 'NGO', icon: Building2 },
          ].map(r => (
            <button
              key={r.val}
              type="button"
              onClick={() => setRole(r.val as 'donor' | 'ngo')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                role === r.val ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <r.icon className="w-3.5 h-3.5" /> {r.label}
            </button>
          ))}
        </div>

        <h1 className="text-2xl font-bold text-gray-900 mb-0.5">
          {resuming ? 'Finish Setup' : 'Sign Up'}
        </h1>
        <p className="text-gray-400 text-xs mb-4">
          {resuming
            ? "You're signed in, but setup didn't finish last time — let's complete it."
            : `Create your ${role === 'donor' ? 'donor' : 'NGO'} account`}
        </p>

        <form onSubmit={handleRegister} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-3">
            <FieldRow label="Full Name">
              <input className={underlineInput} placeholder="John Doe" value={form.full_name} onChange={e => update('full_name', e.target.value)} required />
            </FieldRow>
            <FieldRow label="Phone">
              <input className={underlineInput} placeholder="+60 12-345 6789" value={form.phone} onChange={e => update('phone', e.target.value)} />
            </FieldRow>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FieldRow label={role === 'donor' ? 'Organisation Name' : 'NGO Name'}>
              <input
                className={underlineInput}
                placeholder={role === 'donor' ? "Mama's Kitchen" : 'Food Aid Society'}
                value={form.org_name}
                onChange={e => update('org_name', e.target.value)}
                required
              />
            </FieldRow>
            {role === 'donor' ? (
              <FieldRow label="Business Type">
                <select className={underlineInput} value={form.org_type} onChange={e => update('org_type', e.target.value)}>
                  {['restaurant', 'hotel', 'cafe', 'supermarket', 'household', 'event', 'other'].map(t => (
                    <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                  ))}
                </select>
              </FieldRow>
            ) : (
              <FieldRow label="Contact Person">
                <input className={underlineInput} placeholder="Coordinator name" value={form.contact_person} onChange={e => update('contact_person', e.target.value)} />
              </FieldRow>
            )}
          </div>

          {role === 'ngo' && (
            <FieldRow label="Registration No. (optional)">
              <input className={underlineInput} placeholder="ROC123456" value={form.registration_no} onChange={e => update('registration_no', e.target.value)} />
            </FieldRow>
          )}

          {role === 'donor' && (
            <FieldRow label="Address">
              <input className={underlineInput} placeholder="123 Jalan ABC, Kuala Lumpur" value={form.address} onChange={e => update('address', e.target.value)} />
            </FieldRow>
          )}

          {role === 'ngo' && (
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1">
                <MapPin className="w-3.5 h-3.5 inline mr-1 text-gold-600" />
                NGO Location * <span className="font-normal">— so donors can see you</span>
              </label>

              <div className="scale-[0.85] origin-top -mb-3">
                <LocationPicker onLocationSelect={handleNgoLocationSelect} />
              </div>

              {ngoLocation ? (
                <p className="text-xs text-green-600 mt-1 flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {ngoLocation.address}
                </p>
              ) : (
                <p className="text-xs text-amber-600 mt-1">
                  ⚠️ Click the map or use your current location
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <FieldRow label="Email Address">
              <input
                type="email" className={`${underlineInput} disabled:opacity-60 disabled:cursor-not-allowed`}
                placeholder="you@example.com" value={form.email} onChange={e => update('email', e.target.value)}
                required disabled={resuming}
              />
            </FieldRow>
            {!resuming && (
              <FieldRow label="Password">
                <input type="password" className={underlineInput} placeholder="Min 8 characters" value={form.password} onChange={e => update('password', e.target.value)} required minLength={8} />
              </FieldRow>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition-colors disabled:opacity-50 flex items-center justify-center mt-3"
          >
            {loading
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : resuming ? 'Finish Setup' : `Create ${role === 'donor' ? 'Donor' : 'NGO'} Account`}
          </button>
        </form>

        <p className="text-center text-xs text-gray-500 mt-3">
          Already have an account?{' '}
          <Link href={`/auth/login?role=${role}`} className="text-gold-600 font-semibold hover:underline">Login</Link>
        </p>
      </motion.div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="h-screen flex overflow-hidden">
      <Suspense>
        <RegisterForm />
      </Suspense>
      <AuthBrandPanel />
    </div>
  );
}
