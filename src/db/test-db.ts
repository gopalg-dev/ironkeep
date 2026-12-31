/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { drizzle } from 'drizzle-orm/sqlite-proxy'

import { type AppDb, registerTestTransaction } from './handle'
import * as schema from './schema'

const MIGRATIONS = join(__dirname, '../../drizzle')

/**
 * An in-memory SQLite for the repository tests, on Node's built-in driver: no native module to build,
 * no phone. The same migration files the app ships are applied, so the tests run on the real schema.
 * Rows are returned as value arrays, which is what Drizzle's proxy driver expects. `sent` holds every statement the
 * repository ran, and how many rows came back.
 */
export function openTestDb(): {
  db: AppDb
  close: () => void
  execute: (sql: string) => void
  sent: { sql: string; rows: number }[]
} {
  const sqlite = new DatabaseSync(':memory:')
  const sent: { sql: string; rows: number }[] = []
  for (const name of readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    for (const statement of readFileSync(join(MIGRATIONS, name), 'utf8').split('--> statement-breakpoint')) {
      if (statement.trim()) sqlite.exec(statement)
    }
  }
  const db = drizzle(
    async (sql, params, method) => {
      const statement = sqlite.prepare(sql)
      const args = params as Parameters<typeof statement.all>
      if (method === 'run') {
        statement.run(...args)
        sent.push({ sql, rows: 0 })
        return { rows: [] }
      }
      if (method === 'get') {
        const row = statement.get(...args)
        sent.push({ sql, rows: row ? 1 : 0 })
        return { rows: row ? Object.values(row) : [] }
      }
      const rows = statement.all(...args).map((row) => Object.values(row))
      sent.push({ sql, rows: rows.length })
      return { rows }
    },
    { schema },
  )
  const appDb = db as unknown as AppDb
  registerTestTransaction(appDb, async (fn) => {
    sqlite.exec('BEGIN IMMEDIATE')
    try {
      await fn()
      sqlite.exec('COMMIT')
    } catch (error) {
      sqlite.exec('ROLLBACK')
      throw error
    }
  })
  return {
    db: appDb,
    close: () => sqlite.close(),
    execute: (sql) => {
      sqlite.exec(sql)
    },
    sent,
  }
}
