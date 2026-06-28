'use client';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: string;
  /** Tighter padding/header spacing and a taller max-height — for content-dense popups that should avoid scrolling */
  compact?: boolean;
}

/**
 * Centered popup dialog, rendered via portal straight to document.body.
 * Using a portal (rather than an absolutely-positioned div in the normal tree) avoids a real
 * CSS bug: any ancestor with a `transform` (e.g. a page-enter animation) becomes the containing
 * block for `position: fixed` descendants, which silently breaks centering against the viewport.
 */
export default function Modal({ open, onClose, title, icon, children, maxWidth = 'max-w-lg', compact = false }: ModalProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
            onClick={e => e.stopPropagation()}
            className={`bg-white rounded-2xl shadow-xl w-full ${maxWidth} ${compact ? 'max-h-[94vh]' : 'max-h-[85vh]'} overflow-y-auto`}
          >
            <div className={compact ? 'p-4' : 'p-6'}>
              <div className={`flex items-center justify-between sticky top-0 bg-white ${compact ? 'mb-3' : 'mb-5'}`}>
                <h2 className={`font-bold text-gray-900 flex items-center gap-2 ${compact ? 'text-base' : 'text-lg'}`}>
                  {icon}
                  {title}
                </h2>
                <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
