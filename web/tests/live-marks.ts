/**
 * Helper des tests de section du module 3 (T-04-05) : retrouve, dans un rendu serveur, les flottants affiches sans la
 * marque exigee par D-10. Un flottant est une balise `data-kind="float"` ; il est marque s'il porte lui-meme, ou si
 * l'un de ses ancetres porte, `data-source="posterior"` avec `data-method` (PosteriorNumber, PosteriorInterval) ou
 * `data-source="truth"` (TruthNumber) ou `data-source="draw"` (DrawNumber). Parcours des balises avec une pile, sans dependance.
 */

const TAG = /<(\/?)([a-zA-Z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

function attribute(attrs: string, name: string): string | null {
  const match = new RegExp(`(?:^|\\s)${name}=(?:"([^"]*)"|'([^']*)')`).exec(attrs)
  return match === null ? null : (match[1] ?? match[2] ?? '')
}

function marks(attrs: string): boolean {
  const source = attribute(attrs, 'data-source')
  if (source === 'truth') return true
  // Un tirage de regle d'agent (phase 5, `DrawNumber`) porte sa propre marque : le ticket, jamais une methode.
  if (source === 'draw') return true
  // Un nombre calcule sous la vraie CPD de J1 (phase 5, `OracleNumber`) porte sa marque : le badge texte `agents.regret.kind`, jamais une methode.
  if (source === 'oracle') return true
  // Une moyenne par simulation sur de nombreux J1 (phase 5, `SimNumber`) porte sa marque : `data-method="sampled"` et la pastille « par tirages ».
  if (source === 'simulation') return attribute(attrs, 'data-method') === 'sampled'
  return source === 'posterior' && attribute(attrs, 'data-method') !== null
}

/** Opening tags of every `data-kind="float"` element that has no posterior or truth mark on itself or above. */
export function unmarkedFloats(html: string): string[] {
  const found: string[] = []
  const stack: { name: string; marked: boolean }[] = []
  for (const match of html.replace(/<!--[\s\S]*?-->/g, '').matchAll(TAG)) {
    const closing = match[1] === '/'
    const name = match[2]!.toLowerCase()
    const attrs = match[3] ?? ''
    if (closing) {
      const at = stack.map((entry) => entry.name).lastIndexOf(name)
      if (at >= 0) stack.length = at
      continue
    }
    const marked = (stack.at(-1)?.marked ?? false) || marks(attrs)
    if (attribute(attrs, 'data-kind') === 'float' && !marked) found.push(match[0])
    const selfClosing = attrs.trimEnd().endsWith('/')
    if (!selfClosing && !VOID.has(name)) stack.push({ name, marked })
  }
  return found
}
