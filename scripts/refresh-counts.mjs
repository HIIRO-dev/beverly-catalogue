// Relève les compteurs de téléchargements GitHub Releases et les écrit dans `catalog.json`.
// Variables : GITHUB_TOKEN (fortement conseillé, fourni par le workflow), GITHUB_REPOSITORY.
// Usage local : GITHUB_TOKEN=ghp_xxx node scripts/refresh-counts.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const TOKEN = process.env.GITHUB_TOKEN ?? ''
const RELEASE_URL = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/releases\/download\/([^/]+)\/([^/]+)$/

function headers() {
  const base = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
  return TOKEN ? { ...base, Authorization: `Bearer ${TOKEN}` } : base
}

const cache = new Map()

/** Compte les téléchargements d'un fichier de release (0 si release/asset introuvable). */
async function assetDownloads(owner, repo, tag, assetName) {
  const key = `${owner}/${repo}@${tag}`
  if (!cache.has(key)) {
    cache.set(key, null)
    try {
      const response = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/releases/tags/${encodeURIComponent(tag)}`,
        { headers: headers() },
      )
      if (response.ok) {
        const release = await response.json()
        cache.set(key, new Map((release.assets ?? []).map((asset) => [asset.name, asset.download_count ?? 0])))
      } else {
        console.warn(`Release ${key} introuvable (${response.status}).`)
      }
    } catch (error) {
      console.warn(`Release ${key} injoignable : ${error.message}`)
    }
  }
  const assets = cache.get(key)
  return assets ? (assets.get(assetName) ?? 0) : null
}

const catalogPath = join(ROOT, 'catalog.json')
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))
let changed = false
let unknown = 0

for (const item of catalog.items) {
  const url = typeof item.download_url === 'string' ? item.download_url : ''
  const match = RELEASE_URL.exec(url)
  if (!match) continue
  const owner = match[1]
  const repo = match[2]
  const tag = decodeURIComponent(match[3])
  const assetName = decodeURIComponent(match[4])
  const count = await assetDownloads(owner, repo, tag, assetName)
  if (count === null) {
    unknown += 1
    continue
  }
  const previous = Number.isInteger(item.download_count) ? item.download_count : 0
  if (count !== previous) {
    item.download_count = count
    changed = true
    console.log(`${item.id} : ${previous} → ${count} téléchargements`)
  }
}

if (changed) {
  catalog.updated_at = new Date().toISOString().slice(0, 10)
  writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
  console.log('catalog.json mis à jour.')
} else {
  console.log('Aucun changement de compteur.')
}
if (unknown > 0) console.warn(`${unknown} release(s)/asset(s) introuvable(s) — compteurs inchangés pour ces items.`)
