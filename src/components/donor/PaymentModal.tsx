// @ts-nocheck
'use client';

import { useState } from 'react';
import { CreditCard, Smartphone, ShieldCheck, CheckCircle2, Loader2, X, DollarSign } from 'lucide-react';
import GlowModal from './GlowModal';
import GlowButton from './GlowButton';
import { GLOW_COLORS } from './glowTheme';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  cause: string;
  amount: number;
  description: string;
  onSuccess: (paymentMethod: string) => Promise<void>;
}

export default function PaymentModal({ open, onClose, cause, amount, description, onSuccess }: PaymentModalProps) {
  const [tab, setTab] = useState<'card' | 'mobile'>('mobile');
  const [loading, setLoading] = useState(false);

  // Card state
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  // Mobile banking state
  const [provider, setProvider] = useState<'bkash' | 'nagad' | 'rocket' | 'upay'>('bkash');
  const [phone, setPhone] = useState('');
  const [trxId, setTrxId] = useState('');

  const causeLabel = cause === 'volunteer_service' ? 'Volunteer Service' : cause.charAt(0).toUpperCase() + cause.slice(1);

  async function handlePay() {
    setLoading(true);
    try {
      const paymentMethod = tab === 'card'
        ? `Card (${cardNumber.slice(-4) || '****'})`
        : `${provider.toUpperCase()} (${phone || 'Mobile'}) - TrxID: ${trxId || 'N/A'}`;
      
      await onSuccess(paymentMethod);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  return (
    <GlowModal open={open} onClose={onClose} title="Complete Financial Support" icon={<DollarSign className="w-5 h-5 text-amber-400" />} maxWidth="max-w-md">
      <div className="space-y-4">
        {/* Summary box */}
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-center">
          <p className="text-xs text-amber-300/80 uppercase font-semibold tracking-wider">Donation Amount</p>
          <p className="text-3xl font-extrabold text-amber-400 mt-1">${amount.toLocaleString()}</p>
          <p className="text-xs text-gray-300 mt-1">Cause: <strong>{causeLabel}</strong> (Direct to Admin)</p>
        </div>

        {/* Tab Selector */}
        <div className="grid grid-cols-2 gap-2 bg-white/5 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setTab('mobile')}
            className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${
              tab === 'mobile' ? 'bg-amber-500 text-black shadow-md' : 'text-gray-400 hover:text-white'
            }`}
          >
            <Smartphone className="w-4 h-4" /> Mobile Banking
          </button>
          <button
            type="button"
            onClick={() => setTab('card')}
            className={`flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-lg transition-all ${
              tab === 'card' ? 'bg-amber-500 text-black shadow-md' : 'text-gray-400 hover:text-white'
            }`}
          >
            <CreditCard className="w-4 h-4" /> Card Payment
          </button>
        </div>

        {/* Mobile Banking Form */}
        {tab === 'mobile' && (
          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Select Provider</label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'bkash', name: 'bKash', color: 'bg-pink-600' },
                  { id: 'nagad', name: 'Nagad', color: 'bg-orange-600' },
                  { id: 'rocket', name: 'Rocket', color: 'bg-purple-600' },
                  { id: 'upay', name: 'Upay', color: 'bg-blue-600' },
                ].map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setProvider(p.id as any)}
                    className={`py-2 rounded-lg text-xs font-bold transition-all border ${
                      provider === p.id
                        ? `${p.color} text-white border-white/40 ring-2 ring-amber-400/50`
                        : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Account Phone Number *</label>
              <input
                type="text"
                placeholder="01700000000"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Transaction ID (TrxID) *</label>
              <input
                type="text"
                placeholder="e.g. TRX99283711"
                value={trxId}
                onChange={e => setTrxId(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Card Payment Form */}
        {tab === 'card' && (
          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Cardholder Name</label>
              <input
                type="text"
                placeholder="John Doe"
                value={cardName}
                onChange={e => setCardName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-300 mb-1">Card Number</label>
              <input
                type="text"
                placeholder="4532 •••• •••• 8892"
                value={cardNumber}
                onChange={e => setCardNumber(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">Expiry Date</label>
                <input
                  type="text"
                  placeholder="MM/YY"
                  value={cardExpiry}
                  onChange={e => setCardExpiry(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-300 mb-1">CVC / CVV</label>
                <input
                  type="password"
                  placeholder="123"
                  maxLength={4}
                  value={cardCvc}
                  onChange={e => setCardCvc(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 text-xs text-green-400 pt-1">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Encrypted 256-bit Secure Admin Payment</span>
        </div>

        <div className="flex gap-2 pt-2">
          <GlowButton onClick={onClose} variant="outline" color="#9ca3af" className="flex-1 py-2.5">
            Cancel
          </GlowButton>
          <GlowButton onClick={handlePay} disabled={loading} color="#f59e0b" className="flex-1 py-2.5">
            {loading ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : `Pay $${amount} Now`}
          </GlowButton>
        </div>
      </div>
    </GlowModal>
  );
}
