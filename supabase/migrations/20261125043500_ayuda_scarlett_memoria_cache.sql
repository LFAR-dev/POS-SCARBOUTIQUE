-- Historial y caché individual de Ayuda Scarlett.
-- Cada cuenta conserva solo sus propias preguntas y respuestas.
-- Los mensajes repetidos se reutilizan sin llamar a OpenAI; no se comparten datos entre cuentas.
CREATE TABLE IF NOT EXISTS public.assistant_chat_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_hash text NOT NULL CHECK (length(question_hash)=64),
  question_text text NOT NULL CHECK (char_length(question_text) BETWEEN 2 AND 1800),
  answer_text text NOT NULL CHECK (char_length(answer_text) BETWEEN 2 AND 3500),
  answer_mode text NOT NULL CHECK (answer_mode IN ('guide','ai')),
  cacheable boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_asked_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  reuse_count integer NOT NULL DEFAULT 0 CHECK (reuse_count>=0),
  CONSTRAINT assistant_memory_unique_question UNIQUE(user_id,question_hash)
);
CREATE INDEX IF NOT EXISTS assistant_chat_memory_recent
  ON public.assistant_chat_memory(user_id,last_asked_at DESC);
CREATE INDEX IF NOT EXISTS assistant_chat_memory_expiry
  ON public.assistant_chat_memory(expires_at);
ALTER TABLE public.assistant_chat_memory ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assistant_chat_memory FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_chat_memory TO authenticated;

DROP POLICY IF EXISTS assistant_chat_memory_read_own ON public.assistant_chat_memory;
CREATE POLICY assistant_chat_memory_read_own ON public.assistant_chat_memory
FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));

DROP POLICY IF EXISTS assistant_chat_memory_add_own ON public.assistant_chat_memory;
CREATE POLICY assistant_chat_memory_add_own ON public.assistant_chat_memory
FOR INSERT TO authenticated WITH CHECK (user_id=(SELECT auth.uid()));

DROP POLICY IF EXISTS assistant_chat_memory_update_own ON public.assistant_chat_memory;
CREATE POLICY assistant_chat_memory_update_own ON public.assistant_chat_memory
FOR UPDATE TO authenticated
USING (user_id=(SELECT auth.uid())) WITH CHECK (user_id=(SELECT auth.uid()));

DROP POLICY IF EXISTS assistant_chat_memory_delete_own ON public.assistant_chat_memory;
CREATE POLICY assistant_chat_memory_delete_own ON public.assistant_chat_memory
FOR DELETE TO authenticated USING (user_id=(SELECT auth.uid()));
