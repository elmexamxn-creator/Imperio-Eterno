import { useState } from 'react';
import { Shield, LogIn, UserRound, AlertCircle } from 'lucide-react';

interface AuthScreenProps {
  onGoogleLogin: () => Promise<void>;
  onAnonymousLogin: () => Promise<void>;
  onEnterLocalDemo: () => void;
  authError: string | null;
  loading: boolean;
}

const BACKDROP_URL = '/src/assets/images/realm_citadel_backdrop_1797911513599.jpg';

export function AuthScreen({
  onGoogleLogin,
  onAnonymousLogin,
  onEnterLocalDemo,
  authError,
  loading,
}: AuthScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0B1018] flex items-center justify-center p-6">
      {/* Fondo pictórico medieval con scrim de alto contraste */}
      {!imgFailed && (
        <img
          src={BACKDROP_URL}
          alt="Fortaleza medieval al anochecer"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-45"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#080C12] via-[#0B1018]/78 to-[#0B1018]/60" />

      <main className="relative z-10 w-full max-w-lg animate-modal-in">
        <div className="bg-[#111824]/92 backdrop-blur-md border border-[#2B374A] rounded-2xl p-8 md:p-10 space-y-7 shadow-2xl">
          <div className="space-y-3 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl bg-[#D4A14B]/14 border border-[#D4A14B]/35 flex items-center justify-center text-[#E5B863]">
              <Shield className="w-6 h-6" />
            </div>
            <h1
              className="font-display text-3xl md:text-4xl font-bold tracking-wide text-[#F4F6FA]"
              style={{ textWrap: 'balance' }}
            >
              Imperio Eterno
            </h1>
            <p className="text-sm text-[#A5B3C7] leading-relaxed max-w-sm mx-auto">
              Estrategia y conquista en tiempo real. Expande tus murallas, comanda marchas sobre el mapa continental y asciende hasta la Liga Diamante.
            </p>
          </div>

          {authError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#C84343]/15 border border-[#C84343]/40 text-xs text-[#F2B5B5] leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#E06C6C]" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => void onGoogleLogin()}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg bg-[#D4A14B] text-[#0B1018] font-semibold text-sm hover:bg-[#E2B463] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'Conectando...' : 'Continuar con Google'}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void onAnonymousLogin()}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg bg-[#1A2434] text-[#E6EBF2] border border-[#304057] font-semibold text-sm hover:bg-[#223045] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserRound className="w-4 h-4 text-[#A5B3C7]" />
              Entrar como Invitado
            </button>

            <div className="pt-2 text-center">
              <button
                type="button"
                disabled={loading}
                onClick={onEnterLocalDemo}
                className="text-xs text-[#9AA8BD] hover:text-[#E5B863] underline underline-offset-4 transition-colors cursor-pointer"
              >
                Probar mapa al instante (modo local)
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#222E40] flex items-center justify-center gap-2 text-xs text-[#8090A8]">
            <span>19 ciudades</span>
            <span aria-hidden="true">·</span>
            <span>Combate en vivo</span>
            <span aria-hidden="true">·</span>
            <span>Ligas por temporada</span>
          </div>
        </div>
      </main>
    </div>
  );
}
