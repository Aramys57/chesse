// Lo que decide la app: qué sugerir, qué preguntar, cuándo ayudar menos y cómo juntar los datos de dos equipos.
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { LECCIONES } from '../src/contenido/lecciones.ts'
import type { Partida } from '../src/datos/almacen.ts'
import { abrirArchivo } from '../src/datos/pasar.ts'
import { anotar, anotarErrores, anotarSituacion, anotarSuelto, estadoDe, juntar, progresoNuevo } from '../src/datos/progreso.ts'
import datos from '../src/datos/situaciones.json'
import type { Situacion } from '../src/datos/situaciones.ts'
import { queHagoHoy, repetidos } from '../src/guia/hoy.ts'
import { armarTanda, explicarSegura, preguntaRival } from '../src/guia/tanda.ts'

const todas = datos as unknown as Situacion[]
const partida = (x: Partial<Partida> = {}): Partida => ({ id: 'a', version: 1, modo: 'libre', yo: 'w', nivel: 1, inicio: '', fin: new Date().toISOString(), jugadas: Array(20).fill('e2e4'), final: { motivo: 'mate', ganador: 'b' }, descuidos: [], ...x } as Partida)
const vista = { version: 1, capitulos: [], momentos: [], bien: null, practicar: { paso: 4, titulo: '', texto: '' } } as Partida['devolucion']
const conRutina = () => ({ ...progresoNuevo(), lecciones: { rutina: 'x' } })

describe('la ayuda se va retirando', () => {
  it('tres bien seguidas: pregunta menos. Dos mal: ayuda más', () => {
    let p = progresoNuevo()
    expect(p.pasos[1].nivel).toBe(3)
    for (let i = 0; i < 3; i++) p = anotar(p, 1, true)
    expect(p.pasos[1].nivel).toBe(2)
    for (let i = 0; i < 9; i++) p = anotar(p, 1, true)
    expect(p.pasos[1].nivel).toBe(0)
    p = anotar(anotar(p, 1, false), 1, false)
    expect(p.pasos[1].nivel).toBe(1)
    expect(p.pasos[2].nivel).toBe(3)
  })
  it('las situaciones cuentan para el progreso, pero no cambian la ayuda', () => {
    let p = progresoNuevo()
    for (let i = 0; i < 6; i++) p = anotarSuelto(p, 4, true)
    expect(p.pasos[4].nivel).toBe(3)
    expect(estadoDe(p.pasos[4]).estado).toBe('solo')
  })
  it('con pocos datos no dice nada', () => {
    let p = progresoNuevo()
    for (let i = 0; i < 4; i++) p = anotarSuelto(p, 2, false)
    expect(estadoDe(p.pasos[2]).estado).toBe('sinDatos')
    expect(estadoDe(anotarSuelto(p, 2, false).pasos[2]).estado).toBe('cuesta')
  })
})

describe('¿qué hago hoy?', () => {
  it('empieza por la rutina, sigue con una partida y después con su devolución', () => {
    expect(queHagoHoy(progresoNuevo(), []).ruta).toBe('leccion/rutina')
    expect(queHagoHoy(conRutina(), []).ruta).toBe('nueva')
    expect(queHagoHoy(conRutina(), [partida()]).ruta).toBe('devolucion/a')
  })
  it('un error que se repite manda a practicar eso, y al terminar pasa a otra cosa', () => {
    let p = conRutina() as ReturnType<typeof progresoNuevo>
    p = anotarErrores(p, 'a', [{ tipo: 'dejada', paso: 4 }])
    expect(repetidos(p)[0].partidas).toBe(1)
    p = anotarErrores(p, 'b', [{ tipo: 'dejada', paso: 4 }])
    const l = [partida({ devolucion: vista })]
    expect(queHagoHoy(p, l).ruta).toBe('leccion/valores')
    expect(queHagoHoy(p, l).motivo).toContain('2 de tus últimas 2')
    p = { ...p, lecciones: { rutina: 'x', valores: 'x', contar: 'x' } }
    expect(queHagoHoy(p, l).ruta).toBe('situaciones/segura')
    for (const s of todas.filter((x) => x.tipo === 'segura').slice(0, 5)) p = anotarSituacion(p, s.id, true)
    expect(queHagoHoy(p, l).ruta).not.toBe('situaciones/segura')
  })
  it('si está todo hecho, igual propone algo', () => {
    const p = { ...progresoNuevo(), lecciones: Object.fromEntries(LECCIONES.map((l) => [l.id, 'x'])) }
    expect(queHagoHoy(p, [partida({ devolucion: vista })]).ruta).toBe('situaciones/mezcla')
  })
})

describe('tandas', () => {
  it('la mezclada trae cinco distintas y siempre alguna sin nada para ganar', () => {
    for (let i = 0; i < 20; i++) {
      const t = armarTanda(todas, progresoNuevo(), 'mezcla', [])
      expect(new Set(t.map((s) => s.id)).size).toBe(5)
      expect(t.some((s) => s.tipo === 'jugada' && (s.tema === 'tranquila' || s.tema === 'defender'))).toBe(true)
    }
  })
  it('no repite las que ya salieron bien mientras haya nuevas', () => {
    let p = progresoNuevo()
    const primera = armarTanda(todas, p, 'rival', [])
    for (const s of primera) p = anotarSituacion(p, s.id, true)
    const segunda = armarTanda(todas, p, 'rival', [])
    expect(segunda.some((s) => primera.includes(s))).toBe(false)
  })
  it('cada pregunta tiene una sola respuesta buena y textos completos', () => {
    for (const s of todas) {
      if (s.tipo === 'rival') {
        const q = preguntaRival(s)
        expect(q.opciones.filter((o) => o.bien), s.id).toHaveLength(1)
        expect(q.opciones.length, s.id).toBeGreaterThanOrEqual(2)
        for (const o of q.opciones) expect(o.texto + o.comentario).not.toMatch(/undefined|null|NaN|\ba el\b|\bde el\b/)
      }
      if (s.tipo === 'segura') {
        const t = explicarSegura(s)
        expect(t).not.toMatch(/undefined|null|NaN/)
        // Si dice que nadie la defiende, que sea verdad.
        const j = new Chess(s.fen)
        if (t.includes('nadie')) expect(j.attackers(s.casilla as never, j.turn() === 'w' ? 'b' : 'w')).toHaveLength(0)
      }
    }
  })
})

describe('pasar datos', () => {
  it('juntar no pierde nada y no repite', () => {
    const a = anotarErrores(anotarSituacion(progresoNuevo(), 'x', true), 'p1', [{ tipo: 'dejada', paso: 4 }])
    const b = anotarErrores(anotarSituacion(progresoNuevo(), 'y', false), 'p2', [{ tipo: 'amenaza', paso: 1 }])
    const c = juntar(a, b)
    expect(Object.keys(c.situaciones).sort()).toEqual(['x', 'y'])
    expect(c.errores).toHaveLength(2)
    expect(juntar(c, b)).toEqual(c)
  })
  it('un archivo cualquiera se rechaza y una partida dañada no entra', () => {
    expect(() => abrirArchivo('hola')).toThrow('no es de Chesse')
    expect(() => abrirArchivo('{"app":"otra"}')).toThrow('no es de Chesse')
    expect(() => abrirArchivo('{"app":"chesse","version":2,"partidas":[]}')).toThrow('más nueva')
    const buena = partida({ jugadas: ['e2e4', 'e7e5'] }), mala = partida({ id: 'b', jugadas: ['e2e5'] })
    expect(abrirArchivo(JSON.stringify({ app: 'chesse', version: 1, partidas: [buena, mala] })).partidas.map((x) => x.id)).toEqual(['a'])
  })
})
