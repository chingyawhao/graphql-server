import { Server } from 'http'
import * as fs from 'fs'
import * as path from 'path'

import getApp from '../src/app'

export const runTestingApp = async (): Promise<TestingApp> => {
  const utilities = {}
  const app = getApp(utilities)
  const server = app.listen()
  await Promise.all([
    new Promise((resolve, reject) => {
      app.once('listening', resolve)
      app.once('error', reject)
    }),
  ])
  return {
    server,
    utilities,
  }
}
export const destroyTestingApp = async (app: TestingApp) => {
  const publicDir = path.join(__dirname, '..', 'src', 'public')
  fs.rmSync(publicDir, { recursive: true, force: true })
  fs.mkdirSync(publicDir)
  await new Promise<void>((resolve, reject) =>
    app.server.close((error) => {
      if (error) reject(error)
      else resolve()
    })
  )
}
export type TestingApp = {
  server: Server
  utilities: {}
}
