import { describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { TOUR_STEPS, targetId } from '../src/core/tour/steps'
import App from '../src/App.svelte'
import Estimation from '../src/ui/Estimation.svelte'
import Live from '../src/ui/Live.svelte'

// Visites guidees : cibles reelles de la page pour chaque module (WEB-09, D-15). Rendu serveur de la page entiere.
// Le plan 05-08 etend ce fichier pour le module 3.

const page = (): string => render(App).body
const count = (out: string, needle: string): number => out.split(needle).length - 1

describe('module 2 : cibles de la visite dans la page (rendu serveur)', () => {
  it('data-tour="history", "emcurve" et "compare" existent chacun une fois', () => {
    const out = page()
    for (const value of ['history', 'emcurve', 'compare']) {
      expect(count(out, `data-tour="${value}"`), `data-tour ${value}`).toBe(1)
    }
  })

  it('chaque etape pointe un element qui existe une fois, par un id public deja present sur la page', () => {
    const out = page()
    for (const step of TOUR_STEPS.m2) {
      expect(count(out, `id="${targetId(step.target)}"`), `cible ${targetId(step.target)}`).toBe(1)
    }
    expect(count(out, 'id="est-etape-e"')).toBe(1)
  })

  it('les cibles sont la racine des sous-sections, sans autre changement de leur balise', () => {
    const out = page()
    expect(out).toMatch(/<section id="est-historique" class="sub[^"]*" aria-labelledby="est-hist-title" data-tour="history"/)
    expect(out).toMatch(/<section id="est-em" class="sub[^"]*" aria-labelledby="est-em-title" data-tour="emcurve"/)
    expect(out).toMatch(/<section id="est-comparaison" class="sub[^"]*" aria-labelledby="est-cmp-title" data-tour="compare"/)
  })

  it('aucune surbrillance au rendu serveur', () => {
    expect(page()).not.toContain('data-tour-target')
  })

  it('l\'encart tour-m2 est le premier element de #estimation apres le lead, avant le reste du module', () => {
    const out = render(Estimation).body
    const lead = out.indexOf('class="lead')
    const tour = out.indexOf('<section class="tour')
    const setup = out.indexOf('id="est-reglages"')
    const history = out.indexOf('id="est-historique"')
    expect(lead).toBeGreaterThan(-1)
    expect(tour).toBeGreaterThan(lead)
    expect(history).toBeGreaterThan(tour)
    expect(setup === -1 || setup > tour).toBe(true)
    // Rien d'autre que le lead n'est place entre le titre et l'encart : ni navigation interne ni sous-section.
    const between = out.slice(lead, tour)
    expect(between).not.toContain('<nav')
    expect(between).not.toContain('<section')
    expect(count(out, 'data-testid="tour-m2"')).toBe(1)
  })

  it('un seul encart de visite par module : tour-m2 une fois, avec sa zone de statut', () => {
    const out = page()
    expect(count(out, 'data-testid="tour-m2"')).toBe(1)
    expect(count(out, 'data-testid="tour-status-m2"')).toBe(1)
  })

  it('pas de second <header> ni de modale : le bandeau reste le seul', () => {
    const out = render(Estimation).body
    expect(out).not.toContain('<header')
    expect(out).not.toMatch(/role="(alert)?dialog"|aria-modal/)
  })
})

describe('module 3 : cibles de la visite dans la page (rendu serveur)', () => {
  it('data-tour="prior", "posterior" et "method" existent chacun une fois (l\'instance compacte de l\'etape 2 n\'en porte pas)', () => {
    const out = page()
    for (const value of ['prior', 'posterior', 'method']) {
      expect(count(out, `data-tour="${value}"`), `data-tour ${value}`).toBe(1)
    }
  })

  it('chaque etape pointe un element qui existe une fois : id tour-target-* ou ancre publique deja presente', () => {
    const out = page()
    for (const step of TOUR_STEPS.m3) {
      expect(count(out, `id="${targetId(step.target)}"`), `cible ${targetId(step.target)}`).toBe(1)
    }
    expect(count(out, 'id="live-main"')).toBe(1)
    expect(count(out, 'id="agents"')).toBe(1)
  })

  it('les cibles tour:* portent data-tour et id sur le meme element', () => {
    const out = page()
    for (const value of ['prior', 'posterior', 'method']) {
      const pattern = new RegExp(`<[a-z]+ [^>]*(data-tour="${value}"[^>]*id="tour-target-${value}"|id="tour-target-${value}"[^>]*data-tour="${value}")`)
      expect(out, value).toMatch(pattern)
    }
  })

  it('aucun id en double dans la page', () => {
    const ids = [...page().matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]!)
    const seen = new Set<string>()
    const dupes = ids.filter((id) => (seen.has(id) ? true : (seen.add(id), false)))
    expect(dupes).toEqual([])
  })

  it('l\'encart tour-m3 est le premier element de #apprentissage apres le lead, avant la navigation interne et les reglages', () => {
    const out = render(Live).body
    const lead = out.indexOf('class="lead')
    const tour = out.indexOf('<section class="tour')
    const nav = out.indexOf('<nav')
    const setup = out.indexOf('id="live-reglages"')
    expect(lead).toBeGreaterThan(-1)
    expect(tour).toBeGreaterThan(lead)
    expect(nav).toBeGreaterThan(tour)
    expect(setup).toBeGreaterThan(tour)
    const between = out.slice(lead, tour)
    expect(between).not.toContain('<nav')
    expect(between).not.toContain('<section')
    expect(count(out, 'data-testid="tour-m3"')).toBe(1)
  })

  it('un seul encart de visite par module : tour-m3 une fois, avec sa zone de statut ; aucune surbrillance au rendu serveur', () => {
    const out = page()
    expect(count(out, 'data-testid="tour-m3"')).toBe(1)
    expect(count(out, 'data-testid="tour-status-m3"')).toBe(1)
    expect(out).not.toContain('data-tour-target')
  })
})
