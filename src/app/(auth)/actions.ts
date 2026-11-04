"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const loginSchema = z.object({
  email: z.string().email("Correo inválido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
});

const registerSchema = z.object({
  full_name: z.string().min(2, "Ingresa tu nombre completo"),
  email: z.string().email("Correo inválido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
});

export async function login(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    if (error.message.includes("Email not confirmed")) {
      return {
        error: "Debes confirmar tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.",
      };
    }
    return { error: "Credenciales incorrectas. Verifica tu correo y contraseña." };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function register(formData: FormData) {
  const parsed = registerSchema.safeParse({
    full_name: formData.get("full_name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const supabase = await createClient();

  const { data: existingProfiles } = await supabase
    .from("profiles")
    .select("id")
    .limit(1);

  const isFirstUser = !existingProfiles || existingProfiles.length === 0;

  // Detectar la URL base dinámicamente (Codespaces o localhost)
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000";

  const { data: authData, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.full_name,
      },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });

  if (error) {
    if (error.message.includes("already registered")) {
      return { error: "Este correo ya está registrado. Intenta iniciar sesión." };
    }
    return { error: error.message };
  }

  if (!authData.user) {
    return { error: "No se pudo crear la cuenta. Intenta de nuevo." };
  }

  if (isFirstUser) {
    await supabase
      .from("profiles")
      .update({ role: "admin", full_name: parsed.data.full_name })
      .eq("id", authData.user.id);
  }

  // Si Supabase requiere confirmación de email, no hay sesión activa
  if (!authData.session) {
    return {
      success: true,
      message:
        "Cuenta creada. Revisa tu correo, haz clic en el enlace de confirmación y serás redirigido automáticamente.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
