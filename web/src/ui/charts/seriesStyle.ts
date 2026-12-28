/**
 * Grammaire des sept series de `AgentCurve` (phase 5, 05-UI-SPEC « Sept series de AgentCurve ») : le trait et la marque de
 * chaque serie, son nom et le mot de son style. Une seule source pour le graphique, sa legende et les cases `SeriesToggles` :
 * la serie se reconnait a sa forme, a son trait et a son etiquette, jamais a sa teinte. Fonctions pures, sans DOM.
 */
import { AGENT_IDS } from '../../core/agents/constants'
import type { SeriesId } from '../../state/agents.svelte'
import { t } from '../../state/locale.svelte'
import { formatCount } from '../format'

/** Les sept series dans l'ordre d'affichage : vous, les cinq agents dans l'ordre fixe, puis l'oracle (option apres la revelation). */
export const SERIES_ORDER: readonly SeriesId[] = ['you', ...AGENT_IDS, 'oracle']

export type SeriesShape = 'disc' | 'square' | 'triangle' | 'cross' | 'plus' | 'ring' | 'diamond'

/** Forme de la marque de chaque serie (toutes les N/10 mains). */
export const SERIES_SHAPE: Record<SeriesId, SeriesShape> = {
  you: 'disc',
  plugin: 'square',
  bayes: 'triangle',
  eps: 'cross',
  ts: 'plus',
  voi: 'ring',
  oracle: 'diamond',
}

/** Trait de chaque serie : epaisseur, tirets (`null` : plein) et teinte (`muted` : `--text-muted`, sinon `--text`). */
export const SERIES_STROKE: Record<SeriesId, { width: number; dash: string | null; muted: boolean }> = {
  you: { width: 3, dash: null, muted: false },
  plugin: { width: 2, dash: null, muted: true },
  bayes: { width: 2, dash: '12 4', muted: false },
  eps: { width: 2, dash: '2 4', muted: false },
  ts: { width: 2, dash: '10 4 2 4', muted: true },
  voi: { width: 2, dash: '20 6', muted: false },
  oracle: { width: 1, dash: null, muted: false },
}

/** Nom court d'une serie, dans la langue courante ; le VOI porte toujours son horizon (jamais le nom de l'agent sans lui). */
export function seriesName(id: SeriesId, horizon: number, lang: string): string {
  if (id === 'you') return t('live.gain.you')
  if (id === 'oracle') return t('agents.series.oracle')
  if (id === 'voi') return t('agents.a.voi.short.h', { h: formatCount(horizon, lang) })
  return t(`agents.a.${id}.short`)
}

/** Mot du style d'une serie (trait et marque), pour la legende et les cases. */
export function seriesStyleWord(id: SeriesId): string {
  return id === 'you' ? t('live.style.you') : t(`agents.style.${id}`)
}
