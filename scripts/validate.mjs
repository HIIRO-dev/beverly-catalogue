// Validation de `catalog.json` pour le dépôt communautaire Beverly Hub.
// Usage : node scripts/validate.mjs
// Sortie : 0 si tout est valide, 1 sinon (liste des erreurs).
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SLUG = /^[a-z0-9][a-z0-9-]*$/
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/
const ICON = /^[a-z0-9-]+$/i

/** Vérifie une fiche d'item. `repo` (owner/repo) active le contrôle des URL de release. */
export function validateItem(item, ctx) {
  const errors = []
  const at = (message) => errors.push(`${item?.id ?? '?'} : ${message}`)
  if (!item || typeof item !== 'object' || Array.isArray(item)) return ['item : objet attendu']

  if (typeof item.id !== 'string' || !SLUG.test(item.id) || item.id.length > 60)
    at('id invalide (minuscules, chiffres, tirets, 60 caractères max)')
  if (typeof item.name !== 'string' || item.name.trim().length < 2) at('name manquant')
  if (typeof item.category !== 'string' || !ctx.categories.has(item.category))
    at(`catégorie inconnue « ${item.category} »`)
  if (item.collection != null) {
    const collection = ctx.collections.get(item.collection)
    if (!collection) at(`collection inconnue « ${item.collection} »`)
    else if (collection !== item.category)
      at(`la collection « ${item.collection} » appartient à la catégorie « ${collection} »`)
  }
  if (typeof item.tagline !== 'string' || item.tagline.trim().length < 5) at('tagline trop courte')
  if (typeof item.description !== 'string' || item.description.trim().length < 20)
    at('description trop courte (20 caractères minimum)')
  if (typeof item.version !== 'string' || item.version.trim() === '') at('version manquante')
  if (typeof item.author !== 'string' || item.author.trim() === '') at('author manquant')
  if (!Number.isFinite(item.size) || item.size <= 0) at('size doit être un nombre positif (octets)')
  if (item.last_update != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(item.last_update)))
    at('last_update doit être au format AAAA-MM-JJ')
  if (item.tags != null && (!Array.isArray(item.tags) || item.tags.some((t) => typeof t !== 'string')))
    at('tags doit être une liste de chaînes')
  if (item.screenshots != null) {
    if (!Array.isArray(item.screenshots)) at('screenshots doit être une liste')
    else if (item.screenshots.some((url) => typeof url !== 'string' || !/^https?:\/\//i.test(url)))
      at('screenshots : URL http(s) attendues')
  }
  if (item.icon != null && item.icon !== '' && !ICON.test(String(item.icon)) && !/^https?:\/\//i.test(String(item.icon)))
    at('icon doit être un nom simple ou une URL http(s)')
  if (item.icon_url != null && item.icon_url !== '' && !/^https?:\/\//i.test(String(item.icon_url)))
    at('icon_url doit être une URL http(s)')
  if (item.banner_url != null && item.banner_url !== '' && !/^https?:\/\//i.test(String(item.banner_url)))
    at('banner_url doit être une URL http(s)')

  if (item.filename != null) {
    const name = String(item.filename)
    if (name.includes('/') || name.includes('\\') || name.includes('..') || /\s/.test(name))
      at('filename ne doit contenir ni espace ni chemin')
    if (!/\.(zip|exe|7z|rar|msi)$/i.test(name)) at('filename : extension .zip, .exe, .7z, .rar ou .msi attendue')
  }

  const url = item.download_url
  if (url == null) {
    // Pas encore hébergé : accepté (l'item reste visible mais non téléchargeable).
  } else if (typeof url !== 'string') {
    at('download_url invalide')
  } else if (url.startsWith('bundled:')) {
    // Ressource intégrée (démos).
  } else {
    const match = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/releases\/download\/([^/]+)\/([^/]+)$/.exec(url)
    if (!match) {
      at('download_url doit être une URL de release GitHub (https://github.com/owner/repo/releases/download/tag/fichier)')
    } else if (ctx.repo && `${match[1]}/${match[2]}`.toLowerCase() !== ctx.repo.toLowerCase()) {
      at(`download_url doit pointer vers le dépôt ${ctx.repo}`)
    } else if (item.filename != null && decodeURIComponent(match[4]) !== String(item.filename)) {
      at('filename doit correspondre au fichier de download_url')
    }
  }

  if (item.download_count != null && (!Number.isInteger(item.download_count) || item.download_count < 0))
    at('download_count doit être un entier positif ou nul')
  if (item.launch != null) {
    if (typeof item.launch !== 'object' || Array.isArray(item.launch)) at('launch invalide')
    else {
      if (item.launch.exe != null && (typeof item.launch.exe !== 'string' || item.launch.exe.includes('..')))
        at('launch.exe invalide')
      if (item.launch.args != null && (!Array.isArray(item.launch.args) || item.launch.args.some((a) => typeof a !== 'string')))
        at('launch.args doit être une liste de chaînes')
    }
  }
  if (item.requirements != null && (!Array.isArray(item.requirements) || item.requirements.some((r) => typeof r !== 'string')))
    at('requirements doit être une liste de chaînes')
  if (item.changelog != null) {
    if (!Array.isArray(item.changelog)) at('changelog doit être une liste')
    else
      for (const entry of item.changelog) {
        if (!entry || typeof entry.version !== 'string' || !Array.isArray(entry.notes))
          at('changelog : entrée { version, date, notes[] } attendue')
      }
  }
  return errors
}

/** Contexte de validation construit depuis le catalogue. */
export function buildContext(catalog, repo = process.env.GITHUB_REPOSITORY ?? '') {
  const categories = new Set((catalog.categories ?? []).map((entry) => entry.id))
  const collections = new Map((catalog.collections ?? []).map((entry) => [entry.id, entry.category]))
  return { categories, collections, repo }
}

/** Valide le catalogue complet ; renvoie la liste des erreurs. */
export function validateCatalog(catalog, repo = process.env.GITHUB_REPOSITORY ?? '') {
  const errors = []
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) return ['catalog.json : objet attendu']
  if (catalog.schema !== 1) errors.push('schema doit valoir 1')
  if (typeof catalog.name !== 'string' || catalog.name.trim() === '') errors.push('name manquant')
  if (!Array.isArray(catalog.categories) || catalog.categories.length === 0) errors.push('categories manquantes')
  if (!Array.isArray(catalog.collections)) errors.push('collections doit être une liste')
  if (!Array.isArray(catalog.items)) errors.push('items doit être une liste')
  if (errors.length > 0) return errors

  const categoryIds = new Set()
  for (const category of catalog.categories) {
    if (!category || typeof category.id !== 'string' || !ID.test(category.id)) {
      errors.push(`catégorie : id invalide « ${category?.id} »`)
      continue
    }
    if (categoryIds.has(category.id)) errors.push(`catégorie en double : ${category.id}`)
    categoryIds.add(category.id)
    if (typeof category.name !== 'string' || category.name.trim() === '')
      errors.push(`catégorie ${category.id} : name manquant`)
  }
  const collectionIds = new Set()
  for (const collection of catalog.collections) {
    if (!collection || typeof collection.id !== 'string' || !ID.test(collection.id)) {
      errors.push(`collection : id invalide « ${collection?.id} »`)
      continue
    }
    if (collectionIds.has(collection.id)) errors.push(`collection en double : ${collection.id}`)
    collectionIds.add(collection.id)
    if (!categoryIds.has(collection.category))
      errors.push(`collection ${collection.id} : catégorie inconnue « ${collection.category} »`)
  }

  const ctx = buildContext(catalog, repo)
  const itemIds = new Set()
  for (const item of catalog.items) {
    for (const error of validateItem(item, ctx)) errors.push(error)
    if (item && typeof item.id === 'string') {
      if (itemIds.has(item.id)) errors.push(`item en double : ${item.id}`)
      itemIds.add(item.id)
    }
  }
  return errors
}

function main() {
  let catalog
  try {
    catalog = JSON.parse(readFileSync(join(ROOT, 'catalog.json'), 'utf8'))
  } catch (error) {
    console.error(`catalog.json illisible : ${error.message}`)
    process.exit(1)
  }
  const errors = validateCatalog(catalog)
  if (errors.length > 0) {
    console.error(`catalog.json invalide (${errors.length} erreur${errors.length > 1 ? 's' : ''}) :`)
    for (const error of errors) console.error(`  - ${error}`)
    process.exit(1)
  }
  console.log(
    `catalog.json valide : ${catalog.items.length} items, ${catalog.categories.length} catégories, ${catalog.collections.length} collections.`,
  )
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
