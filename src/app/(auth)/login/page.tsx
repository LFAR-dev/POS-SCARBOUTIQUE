import { AuthForm } from "./auth-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const errorMessage =
    params.error === "auth_callback_failed"
      ? "El enlace de confirmación expiró o no es válido. Intenta iniciar sesión o crea la cuenta de nuevo."
      : null;

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[#F8F6F2] px-4 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 sm:mb-10">
          <h1 className="font-[family-name:var(--font-playfair)] text-3xl sm:text-4xl text-[#292725] tracking-tight">
            Scarlett Boutique
          </h1>
          <p className="mt-2 text-xs sm:text-sm tracking-[0.3em] text-[#B69A67] uppercase">
            My Style
          </p>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
            {errorMessage}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-[0_4px_24px_rgba(41,39,37,0.06)] border border-[#E8DFD3] p-6 sm:p-8">
          <AuthForm />
        </div>

        <p className="text-center text-xs text-[#82786E] mt-6 sm:mt-8">
          Sistema exclusivo para personal autorizado
        </p>
      </div>
    </div>
  );
}
