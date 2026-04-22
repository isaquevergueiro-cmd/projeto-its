import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1'

serve(async (req) => {
  try {

    const payload = await req.json()
    const { type, table, record } = payload

  
    if (type === 'DELETE') {
      const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')
      await supabaseAdmin.from('documentos_embeddings').delete().eq('documento_id', payload.old_record.id)
      return new Response(JSON.stringify({ message: 'Vetor deletado' }), { status: 200 })
    }

    let textoParaVetorizar = '';
    let titulo = '';

    // Monta o texto rico baseado na tabela
    if (table === 'processos') {
      titulo = record.nome;
      textoParaVetorizar = `PROCESSO: ${record.nome}. DESCRIÇÃO: ${record.descricao || 'Sem descrição.'}`;
    } else if (table === 'instrucoes_trabalho') {
      titulo = record.titulo;
      textoParaVetorizar = `IT: ${record.codigo} - ${record.titulo}.\nOBJETIVO: ${record.objetivo || 'Não definido'}.\nRESPONSABILIDADE: ${record.responsabilidade || 'Não definida'}.\nPASSO A PASSO: ${record.passo_a_passo || 'Não definido'}.`;
    } else {
      return new Response(JSON.stringify({ message: 'Tabela ignorada' }), { status: 200 })
    }

    // 1. Chama a API do Gemini para criar o Embedding (Vetor)
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${geminiApiKey}`;
    
    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'models/text-embedding-004',
        content: { parts: [{ text: textoParaVetorizar }] }
      })
    });

    const geminiData = await geminiResponse.json();
    
    if (!geminiData.embedding?.values) {
      throw new Error(`Erro no Gemini: ${JSON.stringify(geminiData)}`);
    }

    const vetor = geminiData.embedding.values;

    // 2. Salva o Vetor no Supabase
    const supabaseAdmin = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '')

    // Deleta o antigo (caso seja um UPDATE) para evitar duplicatas
    await supabaseAdmin.from('documentos_embeddings').delete().eq('documento_id', record.id);

    // Insere o novo vetor
    const { error } = await supabaseAdmin.from('documentos_embeddings').insert({
      tipo_documento: table,
      documento_id: record.id,
      titulo: titulo,
      conteudo: textoParaVetorizar,
      embedding: vetor
    });

    if (error) throw error;

    return new Response(JSON.stringify({ success: true, message: 'Vetor gerado com sucesso!' }), { status: 200, headers: { 'Content-Type': 'application/json' } })

  } catch (err: any) {
    console.error("Erro ao gerar embedding:", err.message);
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { 'Content-Type': 'application/json' } })
  }
})