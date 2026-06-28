import { Leaf } from 'lucide-react';
import GoldWaves from './GoldWaves';

/** Golden-white branding panel shown beside login/register/forgot-password forms. */
export default function AuthBrandPanel() {
  return (
    <div className="relative hidden lg:flex flex-1 items-center justify-center overflow-hidden sticky top-0 h-screen">
      <GoldWaves />

      <div className="relative z-10 text-center px-10">
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-brand-600 flex items-center justify-center ring-1 ring-gold-400/50 shadow-[0_4px_24px_rgba(168,123,31,0.35)]">
            <Leaf className="w-7 h-7 text-white" />
          </div>
        </div>
        <h2 className="text-4xl font-bold text-gray-900 tracking-wide">FoodLink</h2>
        <div className="w-12 h-px bg-gold-500 mx-auto my-4" />
        <p className="text-gray-500 text-sm max-w-xs mx-auto leading-relaxed">
          Connecting surplus food with the communities that need it most — in real time.
        </p>
      </div>
    </div>
  );
}
