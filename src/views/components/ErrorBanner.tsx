import { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import type { AppError } from '../../services/errorService';

interface ErrorBannerProps {
  error: AppError | null;
}

function sanitizeTechnicalMessage(raw: string): string {
  return raw
    .replace(/supabase/gi, 'servidor')
    .replace(/vercel/gi, 'la aplicación')
    .replace(/postgrest|postgresql|postgres/gi, 'base de datos')
    .replace(/VITE_[A-Z0-9_]+|VAPID_[A-Z0-9_]+/g, 'configuración interna');
}

export function ErrorBanner({ error }: ErrorBannerProps) {
  const [showDetails, setShowDetails] = useState(false);

  if (!error) return null;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300">
              {error.code}
            </span>
            {error.status && (
              <span className="rounded-md bg-zinc-900/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                HTTP {error.status}
              </span>
            )}
            {error.providerCode && (
              <span className="rounded-md bg-zinc-900/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                REF {error.providerCode}
              </span>
            )}
          </div>

          <p className="font-semibold text-rose-100">{error.message}</p>

          {error.hint && (
            <p className="leading-relaxed text-rose-200/85">{error.hint}</p>
          )}

          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-300/90 active:text-white"
          >
            {showDetails ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" /> Ocultar detalle técnico
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" /> Ver detalle técnico
              </>
            )}
          </button>

          {showDetails && (
            <div className="mt-1.5 space-y-1 rounded-xl border border-rose-500/20 bg-zinc-950/90 p-2.5 font-mono text-[10px] text-zinc-300">
              {error.context && (
                <p>
                  <span className="text-zinc-500">Módulo:</span> {error.context}
                </p>
              )}
              <p className="break-words">
                <span className="text-zinc-500">Detalle:</span>{' '}
                {sanitizeTechnicalMessage(error.rawMessage)}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
