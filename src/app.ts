import * as http from 'http'
import * as path from 'path'
import Koa from 'koa'
import KoaRouter from 'koa-router'
import serve from 'koa-static-server'
import compress from 'koa-compress'
import cors from '@koa/cors'
import useRouter from './router'
import buildKoaRoutes from './http'
import buildWSRoutes from './socket'

export type Utilities = {}
const getApp = (utilities: Utilities) => {
  const app = new Koa()
  const router = new KoaRouter<
    Koa.DefaultState,
    KoaRouter.RouterContext & { request: { body: any } }
  >()
  const server = http.createServer(app.callback())

  buildKoaRoutes(router, utilities)
  buildWSRoutes(server, utilities)
  app.use(compress())
  app.use(cors())
  app.use(useRouter)
  app.use(
    serve({
      rootDir: path.join(__dirname, 'public'),
      rootPath: '/public',
    })
  )
  app.use(router.routes())

  return server
}

export default getApp
