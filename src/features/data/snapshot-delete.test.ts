import { expect, it, jest } from '@jest/globals'
import { Directory, File } from 'expo-file-system'
import { deleteSnapshot, listSnapshots } from './files'

jest.mock('expo-file-system', () => ({
  Paths: { document: 'file:///documents' },
  File: class {
    name: string
    constructor(filename: string) {
      this.name = filename
    }
    modificationTime = 1000
    size = 128
    delete = jest.fn()
  },
  Directory: class {
    exists = true
    list() {
      return []
    }
  },
}))

function entries() {
  const selected = new File('one.zip')
  const other = new File('two.zip')
  const list = jest.spyOn(Directory.prototype, 'list').mockReturnValue([selected, other])
  const [snapshot] = listSnapshots()
  if (!snapshot) throw new Error('Missing test snapshot')
  return { selected, other, snapshot, list }
}

it('removes only the selected local snapshot, never a supplied external file handle', () => {
  const { selected, other, snapshot } = entries()
  const copy = new File('export.zip')
  deleteSnapshot({ ...snapshot, file: copy })
  expect(selected.delete).toHaveBeenCalledTimes(1)
  expect(other.delete).not.toHaveBeenCalled()
  expect(copy.delete).not.toHaveBeenCalled()
})

it('refuses a missing snapshot or one changed since confirmation opened', () => {
  const { selected, other, snapshot, list } = entries()
  expect(() => deleteSnapshot({ ...snapshot, bytes: 5 })).toThrow('changed')
  expect(() => deleteSnapshot({ ...snapshot, at: '2026-10-22' })).toThrow('changed')
  list.mockReturnValue([other])
  expect(() => deleteSnapshot(snapshot)).toThrow('no longer available')
  expect(selected.delete).not.toHaveBeenCalled()
  expect(other.delete).not.toHaveBeenCalled()
})
