"use client";

import { useState, useMemo } from "react";
import { Eye, EyeOff, Check, X } from "lucide-react";

type PasswordInputProps = {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
  showStrength?: boolean;
  placeholder?: string;
};

type Strength = {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
  checks: {
    length: boolean;
    lower: boolean;
    upper: boolean;
    number: boolean;
    symbol: boolean;
  };
};

function evaluatePassword(password: string): Strength {
  const checks = {
    length: password.length >= 8,
    lower: /[a-z]/.test(password),
    upper: /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };

  const passed = Object.values(checks).filter(Boolean).length;
  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (password.length === 0) score = 0;
  else if (passed <= 2) score = 1;
  else if (passed === 3) score = 2;
  else if (passed === 4) score = 3;
  else score = 4;

  const labels = ["", "Muy débil", "Débil", "Buena", "Excelente"];
  const colors = ["", "#C67B5C", "#D4A574", "#B69A67", "#7D8F6B"];

  return {
    score,
    label: labels[score],
    color: colors[score],
    checks,
  };
}

export function PasswordInput({
  id,
  name,
  value,
  onChange,
  autoComplete = "current-password",
  showStrength = false,
  placeholder = "••••••••",
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const strength = useMemo(() => evaluatePassword(value), [value]);

  return (
    <div>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="w-full h-11 px-4 pr-12 rounded-lg border border-[#E8DFD3] bg-[#F8F6F2] text-[#292725] placeholder:text-[#C8BCAF] focus:outline-none focus:ring-2 focus:ring-[#B69A67]/30 focus:border-[#B69A67] transition-colors"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-[#82786E] hover:text-[#292725] transition-colors"
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {showStrength && (
        <div className="mt-3 space-y-2">
          {/* Barra de fuerza */}
          <div className="flex items-center gap-2">
            <div className="flex-1 flex gap-1">
              {[1, 2, 3, 4].map((level) => (
                <div
                  key={level}
                  className="h-1 flex-1 rounded-full transition-colors"
                  style={{
                    backgroundColor:
                      strength.score >= level ? strength.color : "#E8DFD3",
                  }}
                />
              ))}
            </div>
            <span
              className="text-xs font-medium whitespace-nowrap"
              style={{ color: strength.color || "#82786E" }}
            >
              {strength.label || "—"}
            </span>
          </div>

          {/* Checklist de requisitos */}
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <Requirement passed={strength.checks.length} label="8+ caracteres" />
            <Requirement passed={strength.checks.upper} label="Una mayúscula" />
            <Requirement passed={strength.checks.lower} label="Una minúscula" />
            <Requirement passed={strength.checks.number} label="Un número" />
            <Requirement passed={strength.checks.symbol} label="Un símbolo" />
          </ul>
        </div>
      )}
    </div>
  );
}

function Requirement({ passed, label }: { passed: boolean; label: string }) {
  return (
    <li
      className={`flex items-center gap-1.5 ${
        passed ? "text-[#7D8F6B]" : "text-[#82786E]"
      }`}
    >
      {passed ? (
        <Check className="w-3 h-3 shrink-0" />
      ) : (
        <X className="w-3 h-3 shrink-0 opacity-40" />
      )}
      <span className="truncate">{label}</span>
    </li>
  );
}
