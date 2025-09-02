import * as util from 'util'
import Koa from 'koa'
import KoaRouter from 'koa-router'
import * as GraphQL from 'graphql'
import * as querystring from 'querystring'
import { Utilities } from './app'
import { extractSchemaSource, extractOperationSource } from './route/graphql'
import { graphMethods, convertBody } from './route'
import resolveUpload from './route/upload'

const operationNodes = graphMethods.operations.map(({ operation }) => operation)
const builtSchema = GraphQL.buildSchema(`
  ${extractSchemaSource([...graphMethods.schemas, ...operationNodes])}
  type Query {
    ${extractOperationSource(operationNodes, 'Query')}
  }
  type Mutation {
    ${extractOperationSource(operationNodes, 'Mutation')}
  }
`)
const schema = (() => {
  const config = builtSchema.toConfig()
  const types = config.types.map((type) => {
    if (type instanceof GraphQL.GraphQLScalarType && type.name === 'Upload') {
      type.parseValue = resolveUpload.parseValue
      return type
    }
    return type
  })
  return new GraphQL.GraphQLSchema({ ...config, types })
})()
const operations = graphMethods.operations.flatMap(({ operation, resolver }) =>
  operation.definitions.flatMap((definition) =>
    definition.kind === GraphQL.Kind.OBJECT_TYPE_DEFINITION &&
    ['Query', 'Mutation'].includes(definition.name.value)
      ? (definition.fields?.flatMap((field) =>
          field.kind === GraphQL.Kind.FIELD_DEFINITION
            ? [{ name: field.name.value, resolver }]
            : []
        ) ?? [])
      : []
  )
)

// const convertRouteRequest = async (request: Request) => {
//   if (request.headers.has('content-type')) {
//     switch (request.headers.get('content-type')) {
//       case 'application/json':
//         return await request.json()
//       case 'application/x-www-form-urlencoded': {
//         const string = await request.text()
//         return querystring.parse(string)
//       }
//       case 'multipart/form-data': {
//         const form = await request.formData()
//         return Array.from(form.keys()).reduce((data, key) => ({
//           ...data,
//           [key]: form.getAll(key)
//         }), {})
//       }
//     }
//   }
// }

export default (
  router: KoaRouter<
    Koa.DefaultState,
    KoaRouter.RouterContext & { request: { body: any } }
  >,
  utilities: Utilities
) => {
  router.post(graphMethods.path, async (context, next) => {
    const argument = {
      authorization: context.request.header['authorization'],
      userAgent: context.request.header['user-agent'],
    }
    if (context.request.body) {
      let paths: string[] = []
      const body = await GraphQL.execute({
        schema,
        document: GraphQL.parse(context.request.body['query']),
        rootValue: operations.reduce(
          (operations, operation) => ({
            ...operations,
            [operation.name]: (
              ...variables: [
                Record<string, any>,
                { authorization: string; userAgent: string },
              ]
            ) => {
              console.log(`Incoming: ${graphMethods.path}:${operation.name}`)
              paths.push(`/${graphMethods.path}:${operation.name}`)
              return operation.resolver(utilities, ...variables)
            },
          }),
          {}
        ),
        variableValues: context.request.body['variables'],
        contextValue: argument,
      })
      context.body = convertBody(body, {
        paths,
        utilities,
        authorization: argument.authorization,
      })
    }
    next()
  })
}
