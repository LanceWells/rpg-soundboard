import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { AvatarsStorageStructureV1 } from '../config'

const mockState = vi.hoisted<{ config: AvatarsStorageStructureV1; appData: string }>(() => ({
  config: { characters: [], mic: { deviceId: null, thresholdDb: -45, attackMs: 250 }, version: 1 },
  appData: ''
}))

vi.mock('../config', () => ({
  DefaultMicSettings: { deviceId: null, thresholdDb: -45, attackMs: 250 },
  AvatarsConfig: {
    get Config() {
      return mockState.config
    },
    set Config(newConfig: AvatarsStorageStructureV1) {
      mockState.config = structuredClone(newConfig)
    }
  }
}))

vi.mock('../../../utils/paths', () => ({
  GetAppDataPath: () => mockState.appData
}))

import { avatarsApi, avatarsRoot, characterImagePath } from '../api'

let sourceDir: string

beforeEach(() => {
  mockState.appData = mkdtempSync(path.join(tmpdir(), 'avatars-appdata-'))
  sourceDir = mkdtempSync(path.join(tmpdir(), 'avatars-source-'))
  mockState.config = {
    characters: [],
    mic: { deviceId: null, thresholdDb: -45, attackMs: 250 },
    version: 1
  }
})

afterEach(() => {
  rmSync(mockState.appData, { recursive: true, force: true })
  rmSync(sourceDir, { recursive: true, force: true })
})

const sourceImage = (name: string) => {
  const file = path.join(sourceDir, name)
  writeFileSync(file, 'not really an image')
  return file
}

describe('avatarsApi', () => {
  it('creates, renames and lists characters', () => {
    const goblin = avatarsApi.Create({ name: '  Goblin ' })
    expect(goblin.id).toMatch(/^chr-/)
    expect(goblin.name).toBe('Goblin')

    avatarsApi.Rename({ id: goblin.id, name: 'Gobbo' })
    expect(avatarsApi.GetAll().characters.map((c) => c.name)).toEqual(['Gobbo'])
  })

  it('gives a blank name a placeholder', () => {
    expect(avatarsApi.Create({ name: '   ' }).name).toBe('New character')
  })

  it('copies an image in, and removes the one it replaces', async () => {
    const { id } = avatarsApi.Create({ name: 'Goblin' })
    const first = await avatarsApi.SetImage({ id, slot: 'open', sourcePath: sourceImage('a.PNG') })
    const firstFile = first.images.open!
    expect(firstFile).toMatch(/^open-\d+\.png$/)
    expect(existsSync(path.join(avatarsRoot(), id, firstFile))).toBe(true)

    await new Promise((r) => setTimeout(r, 2))
    const second = await avatarsApi.SetImage({ id, slot: 'open', sourcePath: sourceImage('b.jpg') })
    expect(second.images.open).not.toBe(firstFile)
    expect(readdirSync(path.join(avatarsRoot(), id))).toEqual([second.images.open])
  })

  it('refuses files that are not images', async () => {
    const { id } = avatarsApi.Create({ name: 'Goblin' })
    await expect(
      avatarsApi.SetImage({ id, slot: 'open', sourcePath: sourceImage('notes.txt') })
    ).rejects.toThrow(/Unsupported image type/)
  })

  it('deletes a character along with its images', async () => {
    const { id } = avatarsApi.Create({ name: 'Goblin' })
    await avatarsApi.SetImage({ id, slot: 'closed', sourcePath: sourceImage('a.png') })
    await avatarsApi.Delete({ id })
    expect(avatarsApi.GetAll().characters).toEqual([])
    expect(existsSync(path.join(avatarsRoot(), id))).toBe(false)
  })

  it('saves mic settings', () => {
    avatarsApi.SetMic({ deviceId: 'abc', thresholdDb: -30, attackMs: 400 })
    expect(avatarsApi.GetAll().mic).toEqual({ deviceId: 'abc', thresholdDb: -30, attackMs: 400 })
  })

  it('fills in mic settings missing from an older file', () => {
    mockState.config = {
      characters: [],
      mic: { deviceId: 'abc', thresholdDb: -30 } as AvatarsStorageStructureV1['mic'],
      version: 1
    }
    expect(avatarsApi.GetAll().mic).toEqual({ deviceId: 'abc', thresholdDb: -30, attackMs: 250 })
  })
})

describe('characterImagePath', () => {
  const id = 'chr-1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed'

  it('resolves names the API makes', () => {
    expect(characterImagePath(id, 'open-123.png')).toBe(
      path.join(avatarsRoot(), id, 'open-123.png')
    )
  })

  it('rejects anything that could reach another file', () => {
    expect(characterImagePath('..', 'open-123.png')).toBeNull()
    expect(characterImagePath(id, '..\\..\\settings.json')).toBeNull()
    expect(characterImagePath(id, 'open-123.exe')).toBeNull()
    expect(characterImagePath(`${id}/..`, 'open-123.png')).toBeNull()
  })
})
