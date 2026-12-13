import React, { createContext, useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Info, Mountain, X, XCircle } from 'lucide-react';

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <Link to="/" className="inline-flex items-center gap-3 group" aria-label="Beranda NEXORA">
      <span className="relative grid h-11 w-11 place-items-center rounded-2xl bg-teal text-lime shadow-button transition-transform group-hover:-rotate-6">
        <Mountain size={25} strokeWidth={2.4} />
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-lime" />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className={`font-display block text-[1.7rem] tracking-wide ${light ? 'text-white' : 'text-teal-dark'}`}>NEXORA</span>
          <span className={`font-mono mt-1 block text-[9px] font-semibold uppercase tracking-[.28em] ${light ? 'text-lime' : 'text-teal'}`}>Smart Island</span>
        </span>
      )}
    </Link>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'lime' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
};

export function Button({ variant = 'primary', size = 'md', className = '', children, ...props }: ButtonProps) {
  const variants = {
    primary: 'bg-teal text-white shadow-button hover:bg-[#00798D]',
    secondary: 'bg-white text-teal border border-teal/20 hover:border-teal/50 hover:bg-teal-mist',
    lime: 'bg-lime text-teal-dark shadow-button-lime hover:brightness-105',
    ghost: 'bg-transparent text-teal hover:bg-teal/10',
    danger: 'bg-red-600 text-white shadow-[0_5px_0_#7f1d1d] hover:bg-red-500',
  };
  const sizes = {
    sm: 'px-3 py-2 text-xs rounded-xl',
    md: 'px-5 py-3 text-sm rounded-2xl',
    lg: 'px-7 py-4 text-base rounded-2xl',
  };
  return (
    <button
      className={`btn-press inline-flex items-center justify-center gap-2 font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Panel({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <section className={`paper rounded-[1.75rem] ${className}`}>{children}</section>;
}

export function Badge({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-teal-mist px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-teal ${className}`}>
      {children}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-teal-dark/60 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(event) => event.target === event.currentTarget && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            className={`paper max-h-[92vh] w-full ${maxWidth} overflow-auto rounded-[2rem] bg-white`}
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            {title && (
              <header className="sticky top-0 z-10 flex items-center justify-between border-b border-teal/10 bg-white/95 px-6 py-5 backdrop-blur">
                <h2 className="font-display text-3xl text-teal-dark">{title}</h2>
                <button onClick={onClose} className="rounded-full p-2 text-teal transition hover:bg-teal-mist" aria-label="Tutup dialog">
                  <X size={21} />
                </button>
              </header>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function LoadingScreen({ label = 'Menyiapkan pulaumu…' }: { label?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-teal-dark text-white">
      <div className="text-center">
        <div className="mx-auto mb-5 h-14 w-14 animate-spin rounded-full border-4 border-white/15 border-t-lime" />
        <p className="font-display text-2xl">{label}</p>
        <p className="mt-2 font-mono text-[10px] uppercase tracking-[.25em] text-lime">NEXORA Smart Island</p>
      </div>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-teal/20 bg-teal-mist/40 px-6 py-10 text-center">
      <Info className="mx-auto mb-3 text-teal/50" />
      <h3 className="font-display text-2xl text-teal-dark">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-teal-dark/60">{description}</p>
    </div>
  );
}

type Toast = { id: number; message: string; type: 'success' | 'error' | 'info' };
const ToastContext = createContext<{ notify: (message: string, type?: Toast['type']) => void } | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const notify = (message: string, type: Toast['type'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, message, type }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 4200);
  };
  const value = useMemo(() => ({ notify }), []);
  const icons = { success: CheckCircle2, error: XCircle, info: Info };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(92vw,390px)] flex-col gap-3">
        <AnimatePresence>
          {toasts.map((toast) => {
            const Icon = icons[toast.type];
            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 30 }}
                className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-teal/10 bg-white p-4 text-sm text-teal-dark shadow-soft"
              >
                <Icon className={toast.type === 'error' ? 'text-red-500' : toast.type === 'success' ? 'text-green-600' : 'text-teal'} size={20} />
                <span>{toast.message}</span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast harus digunakan di dalam ToastProvider.');
  return context;
}