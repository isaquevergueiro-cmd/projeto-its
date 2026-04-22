import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const MODEL = 'claude-sonnet-4-6'
const MAX_CONTEXT_CHARS = 8000
const MAX_RESPONSE_TOKENS = 2000

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { system, userMessage, history = [], attachments = [] } = await req.json()

    if (!userMessage || typeof userMessage !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Campo "userMessage" é obrigatório.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!anthropicKey) throw new Error('ANTHROPIC_API_KEY não configurada.')

    const systemTruncado = (system || '').slice(0, MAX_CONTEXT_CHARS)

    // Histórico compacto (últimas 6 trocas)
    const recentHistory = (history as { role: string; content: string }[])
      .slice(-6)
      .map(m => ({
        role: m.role === 'ai' ? 'assistant' : 'user',
        content: m.content.slice(0, 1000)
      }))

    const userMsgTruncado = userMessage.slice(0, MAX_CONTEXT_CHARS)

    // Monta conteúdo da mensagem atual — com ou sem imagens
    type ContentBlock =
      | { type: 'text'; text: string }
      | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } }

    let currentContent: string | ContentBlock[]

    const imageAttachments = (attachments as any[]).filter(
      (a: any) => a.type === 'image' && a.data && a.mimeType
    )

    if (imageAttachments.length > 0) {
      const blocks: ContentBlock[] = []
      for (const img of imageAttachments) {
        blocks.push({
          type: 'image',
          source: {
            type: 'base64',
            media_type: img.mimeType,
            data: img.data,
          },
        })
      }
      blocks.push({ type: 'text', text: userMsgTruncado })
      currentContent = blocks
    } else {
      currentContent = userMsgTruncado
    }

    const messages = [
      ...recentHistory,
      { role: 'user', content: currentContent },
    ]

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': anthropicKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_RESPONSE_TOKENS,
        temperature: 0.5,
        system: systemTruncado || 'Você é um Auditor Sênior de Qualidade ISO 9001:2015. Responda em português, de forma técnica e objetiva.',
        messages,
      }),
    })

    if (!response.ok) {
      const err = await response.text()
      throw new Error(`Anthropic API error ${response.status}: ${err}`)
    }

    const data = await response.json()
    const aiText = data.content?.[0]?.text ?? ''

    return new Response(
      JSON.stringify({ text: aiText }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error: any) {
    console.error('[agent-chat] Erro:', error.message)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
