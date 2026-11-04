"use client";

import { useState, useTransition } from "react";
import { Loader2, Check, Mail } from "lucide-react";
import { login, register } from "../actions";
import { PasswordInput } from "@/components/password-input";
import { PasswordGenerator } from "@/components/password-generator";

type Mode = "login" | "register";

export function AuthForm() {
  const [mode, setMode] = useState<Mode>("login");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    setSuccessMessage(null);
    formData.set("password", password);
    startTransition(async () => {
      const action = mode === "login" ? login : register;
      const result = await action(formData);
      if (result?.error) {
        setError(result.error);
      } else if ("success" in result && result.success && "message" in result && result.message) {
        setSuccessMessage(result.message);
        setPassword("");
      }
    });
  }

  function switchMode(newMode: Mode) {
    setMode(newMode);
    setError(null);
    setSuccessMessage(null);
    setPassword("");
  }

  return (
    <div>
      <div className="flex gap-1 p-1 bg-[#F0EBE3] rounded-lg mb-6">
        <button
          type="button"
          onClick={() => switchMode("login")}
          className={`flex-1 h-9 rounded-md text-sm font-medium transition-all ${
            mode === "login"
              ? "bg-white text-[#292725] shadow-sm"
              : "text-[#82786E] hover:text-[#292725]"
          }`}
        >
          Iniciar sesión
        </button>
        <button
          type="button"
          onClick={() => switchMode("register")}
          className={`flex-1 h-9 rounded-md text-sm font-medium transition-all ${
            mode === "register"
              ? "bg-white text-[#292725] shadow-sm"
              : "text-[#82786E] hover:text-[#292725]"
          }`}
        >
          Crear cuenta
        </button>
      </div>

      <h2 className="font-[family-name:var(--font-playfair)] text-2xl text-[#292725] mb-1">
        {mode === "login" ? "Bienvenida" : "Nueva cuenta"}
      </h2>
      <p className="text-sm text-[#82786E] mb-6">
        {mode === "login"
          ? "Ingresa tus credenciales para continuar"
          : "La primera cuenta registrada será la administradora de la boutique"}
      </p>

      {successMessage && (
        <div className="mb-5 p-4 rounded-lg bg-[#7D8F6B]/10 border border-[#7D8F6B]/30 flex gap-3">
          <Mail className="w-5 h-5 text-[#7D8F6B] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-[#7D8F6B]">Cuenta creada</p>
            <p className="text-xs text-[#7D8F6B]/80 mt-1">{successMessage}</p>
          </div>
        </div>
      )}

      <form action={handleSubmit} className="space-y-5">
        {mode === "register" && (
          <div>
            <label
              htmlFor="full_name"
              className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider"
            >
              Nombre completo
            </label>
            <input
              id="full_name"
              name="full_name"
              type="text"
              required
              autoComplete="name"
              placeholder="Aret Scarlett Rodriguez Torres"
              className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] transition-colors"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="email"
            className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider"
          >
            Correo electrónico
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="tu@correo.com"
            className="w-full h-11 px-4 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] transition-colors"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-xs font-medium text-[#82786E] mb-1.5 uppercase tracking-wider"
          >
            Contraseña
          </label>
          <PasswordInput
            id="password"
            name="password"
            value={password}
            onChange={setPassword}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            showStrength={mode === "register"}
          />
          {mode === "register" && <PasswordGenerator onGenerate={setPassword} />}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#C67B5C]/10 border border-[#C67B5C]/30 text-sm text-[#C67B5C]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="w-full h-11 rounded-lg bg-[#B69A67] hover:bg-[#A88A5A] disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium text-sm transition-colors flex items-center justify-center gap-2"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {mode === "login" ? "Ingresando..." : "Creando cuenta..."}
            </>
          ) : (
            <>{mode === "login" ? "Iniciar sesión" : "Crear cuenta"}</>
          )}
        </button>
      </form>
    </div>
  );
}
