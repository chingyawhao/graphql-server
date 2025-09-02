import { AddressInfo } from 'net'
import getApp from './app'

const startServer = async (port: number) => {
  const app = getApp({})

  app.listen(port)
  await Promise.all([
    new Promise((resolve, reject) => {
      app.once('listening', resolve)
      app.once('error', reject)
    }),
  ])

  console.log(`Koa listening on port ${(app.address() as AddressInfo).port}`)
}
startServer(8080)
