-- Drop existing restrictive policy
DROP POLICY IF EXISTS "Admins podem gerenciar dependências" ON public.it_dependencias;

-- Create policy for authenticated users to insert dependencies
CREATE POLICY "Usuários autenticados podem criar dependências"
ON public.it_dependencias
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Create policy for authenticated users to delete dependencies
CREATE POLICY "Usuários autenticados podem remover dependências"
ON public.it_dependencias
FOR DELETE
USING (auth.uid() IS NOT NULL);