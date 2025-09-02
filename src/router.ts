import Koa from 'koa'
import * as querystring from 'querystring'
import getRawBody from 'raw-body'
import * as multiparty from 'multiparty'
import { routes, graphMethods } from './route'
import { Upload } from './route/upload'

const convertFile = (
  files: Record<string, any[]>
): Record<string, Upload[]> => {
  return Object.keys(files).reduce(
    (transformed, key) => ({
      ...transformed,
      [key]: files[key]?.map((file) => ({
        headers: {
          contentDisposition: file?.headers?.['content-disposition'],
          contentType: file?.headers?.['content-type'],
          name: file?.headers?.['name'],
          filename: file?.headers?.['filename'],
          size: file?.headers?.['size'],
        },
        fieldName: file?.['fieldName'],
        originalFilename: file?.['originalFilename'],
        path: file?.['path'],
        size: file?.['size'],
      })),
    }),
    {}
  )
}

const useRouter: Koa.Middleware<{}, { request: { body: any } }> = (
  context,
  next
) =>
  new Promise<void>(async (resolve) => {
    const handleError = () => {
      context.status = 400
      context.body = 'Bad Request'
      resolve()
    }
    if (context.request.url === '/') {
      context.status = 200
      context.body = 'API running...'
      resolve()
    } else if (/\/public\/(.+)\.(svg|png)$/.test(context.request.url)) {
      await next()
      resolve()
    } else if (
      routes.map((route) => route.path).includes(context.request.url)
    ) {
      try {
        if ('content-type' in context.header) {
          if (context.header['content-type'] === 'application/json') {
            const string = await getRawBody(context.req, 'utf-8')
            context.request.body = JSON.parse(string)
          } else if (
            context.header['content-type'] ===
            'application/x-www-form-urlencoded'
          ) {
            const string = await getRawBody(context.req, 'utf-8')
            context.request.body = querystring.parse(string)
          } else if (
            context.header['content-type']?.startsWith('multipart/form-data')
          ) {
            context.request.body = await new Promise<any>((resolve, reject) => {
              const form = new multiparty.Form()
              form.parse(context.req, async (error, fields, files) => {
                if (error) {
                  reject(error)
                } else {
                  resolve({
                    ...fields,
                    ...convertFile(files),
                  })
                }
              })
            })
          }
        }
        await next()
        resolve()
      } catch (error) {
        console.error(error)
        handleError()
      }
    } else if (
      graphMethods.path === context.request.url &&
      'content-type' in context.header
    ) {
      try {
        if (context.header['content-type'] === 'application/json') {
          const string = await getRawBody(context.req, 'utf-8')
          context.request.body = JSON.parse(string)
        } else if (
          ['multipart/graphql', 'multipart/form-data'].some((format) =>
            context.header['content-type']?.startsWith(format)
          )
        ) {
          context.request.body = await new Promise<any>((resolve, reject) => {
            const form = new multiparty.Form()
            form.parse(context.req, async (error, fields, files) => {
              if (error) {
                reject(error)
              } else if (
                (fields.query?.length ?? 0) === 1 &&
                typeof fields.query[0] === 'string'
              ) {
                resolve({
                  query: fields.query[0],
                  variables: convertFile(files),
                })
              } else if (
                (fields.operations?.length ?? 0) === 1 &&
                typeof fields.operations[0] === 'string'
              ) {
                const operation = JSON.parse(fields.operations[0])
                const map = JSON.parse(fields.map[0])
                const uploads = convertFile(files)

                for (const variableKey of Object.keys(map)) {
                  for (const mapVariableKey of map[variableKey]) {
                    const mapKeys = (mapVariableKey as string).split('.')
                    mapKeys.reduce((operation, key, index) => {
                      if (index === mapKeys.length - 1) {
                        operation[key] = Array.isArray(uploads[variableKey])
                          ? uploads[variableKey]?.[0]
                          : uploads[variableKey]
                      }
                      return operation[key]
                    }, operation)
                  }
                }
                resolve(operation)
              }
            })
          })
        }
        await next()
        resolve()
      } catch (error) {
        console.error(error)
        handleError()
      }
    } else {
      handleError()
    }
  })
export default useRouter
