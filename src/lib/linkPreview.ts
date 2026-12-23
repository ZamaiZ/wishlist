import { supabase } from './supabase'

export type LinkPreview = { title: string | null; priceCents: number | null; imageUrl: string | null }

/** Pede ao servidor o que dá para ler da página da loja. `null` quando não dá (loja bloqueou, sem rede…). */
export async function fetchLinkPreview(url: string): Promise<LinkPreview | null> {
  try {
    const { data } = await supabase.auth.getSession()
    const res = await fetch('/api/link-preview', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body: JSON.stringify({ url }),
    })
    return res.ok ? ((await res.json()) as LinkPreview) : null
  } catch {
    return null
  }
}
