import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { safeFetch } from './ssrf.js'
import { serviceClient } from './supabase.js'

export type RehostDeps = {
  fetchImage: (url: string) => Promise<{ finalUrl: string; contentType: string; body: Buffer }>
  upload: (path: string, data: Buffer, contentType: string) => Promise<string>
}

export const defaultRehostDeps: RehostDeps = {
  fetchImage: (url) => safeFetch(url, { maxBytes: 5 * 1024 * 1024, accept: 'image/avif,image/webp,image/*;q=0.8' }),
  upload: async (path, data, contentType) => {
    const storage = serviceClient().storage.from('item-images')
    const { error } = await storage.upload(path, data, { contentType, upsert: false })
    if (error) throw error
    return storage.getPublicUrl(path).data.publicUrl
  },
}

/** Baixa (com proteção SSRF), converte para WebP ≤ 1600 px e sobe no Storage. null se não der. */
export async function rehostImage(url: string, deps: RehostDeps = defaultRehostDeps): Promise<string | null> {
  try {
    const { contentType, body } = await deps.fetchImage(url)
    if (!/^image\//i.test(contentType) || /svg/i.test(contentType)) return null
    const webp = await sharp(body, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer()
    return await deps.upload(`items/${randomUUID()}.webp`, webp, 'image/webp')
  } catch {
    return null
  }
}
