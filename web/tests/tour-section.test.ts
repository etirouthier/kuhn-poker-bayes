import { describe, expect, it } from 'vitest'
import { render } from 'svelte/server'
import { TOUR_STEPS, targetId } from '../src/core/tour/steps'
import App from '../src/App.svelte'
import Estimation from '../src/ui/Estimation.svelte'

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
