import * as http from 'http'
import { WebSocketServer } from 'ws'
import * as GraphQL from 'graphql'
import { Utilities } from './app'
import {
  subscribeEvent,
  unsubscribeEvent,
  SubscriptionEvent,
  SubscriptionMethod,
} from './route/subscription'
import { extractSchemaSource, extractOperationSource } from './route/graphql'
import { graphMethods, convertBody } from './route'

const operationNodes = graphMethods.operations.map(({ operation }) => operation)
const schema = GraphQL.buildSchema(`
  ${extractSchemaSource([...graphMethods.schemas, ...operationNodes])}
  type Query {
    ${extractOperationSource(operationNodes, 'Query')}
  }
  type Subscription {
    ${extractOperationSource(operationNodes, 'Subscription')}
  }
`)
const operations = graphMethods.operations.flatMap(
  ({ operation, ...implementations }) =>
    operation.definitions.flatMap((definition) =>
      definition.kind === GraphQL.Kind.OBJECT_TYPE_DEFINITION &&
      ['Query', 'Subscription'].includes(definition.name.value)
        ? (definition.fields?.flatMap((field) =>
            field.kind === GraphQL.Kind.FIELD_DEFINITION
              ? [
                  {
                    name: field.name.value,
                    subscriber: undefined,
                    ...implementations,
                  },
                ]
              : []
          ) ?? [])
        : []
    )
)

type SocketConnection = {
  authorization: string
  subcriptions: {
    operationId: string
    pubSubIds: number[]
  }[]
}
export default (server: http.Server, utilities: Utilities) => {
  const socket = new WebSocketServer({ server, path: graphMethods.path })
  socket.on('connection', (connection) => {
    let currentConnection: SocketConnection | undefined = undefined
    connection.on('message', async (data) => {
      try {
        const message: SocketMessage = JSON.parse(data.toString())
        const reply = (message: SocketMessage) => {
          if (connection.readyState === WebSocket.OPEN) {
            connection.send(JSON.stringify(message))
          }
        }

        switch (message.type) {
          case 'connection_init':
            if (currentConnection) {
              connection.close(4429, 'Too many initialisation requests')
              break
            }
            if (typeof message.payload?.Authorization === 'string') {
              currentConnection = {
                authorization: message.payload?.Authorization,
                subcriptions: [],
              }
              reply({
                type: 'connection_ack',
              })
            }
            break
          case 'ping':
            reply({
              type: 'pong',
            })
            break
          case 'subscribe': {
            if (!currentConnection) {
              throw new Error('Current connection not found')
            }
            const authorization = currentConnection.authorization
            let pubSubIds: number[] = []
            let paths: string[] = []
            const executeGraphQL = async (
              method: <
                Request extends Record<string, any>,
                Response,
                EventType extends SubscriptionEvent['type'] | undefined,
              >(requests: {
                name: string
                resolver: (
                  utilities: Utilities,
                  request: Request,
                  argument: { authorization: string; userAgent: string }
                ) => any
                subscriber: EventType extends SubscriptionEvent['type']
                  ? SubscriptionMethod<Request, EventType>
                  : undefined
                variables: [
                  Request,
                  { authorization: string; userAgent: string },
                ]
              }) => Promise<Response>
            ) => {
              return await GraphQL.execute({
                schema,
                document: GraphQL.parse(message.payload.query),
                rootValue: operations.reduce(
                  (operations, operation) => ({
                    ...operations,
                    [operation.name]: (
                      ...variables: [
                        Record<string, any>,
                        { authorization: string; userAgent: string },
                      ]
                    ) => method({ ...operation, variables }),
                  }),
                  {}
                ),
                variableValues: message.payload.variables,
                contextValue: { authorization },
              })
            }
            const result = await executeGraphQL(
              async ({ name, resolver, subscriber, variables }) => {
                console.log(`Incoming: ${graphMethods.path}:${name}`)
                paths.push(`/${graphMethods.path}:${name}`)
                if (subscriber) {
                  for (const event of Object.keys(
                    subscriber
                  ) as SubscriptionEvent['type'][]) {
                    const checkShouldUpdate = (subscriber as any)[event]
                    const pubSubId = await subscribeEvent(
                      event,
                      async (payload) => {
                        const shouldUpdate = checkShouldUpdate(
                          variables[0],
                          payload
                        )
                        if (shouldUpdate) {
                          const result = await executeGraphQL(
                            ({ resolver, variables }) =>
                              resolver(utilities, ...variables)
                          )
                          reply({
                            type: 'next',
                            id: message.id,
                            payload: convertBody(result, {
                              paths,
                              utilities,
                              authorization,
                            }),
                          })
                        }
                      }
                    )
                    pubSubIds.push(pubSubId)
                  }
                }
                return resolver(utilities, ...variables)
              }
            )
            currentConnection.subcriptions.push({
              operationId: message.id,
              pubSubIds,
            })
            reply({
              type: 'next',
              id: message.id,
              payload: convertBody(result, { paths, utilities, authorization }),
            })
            break
          }
          case 'complete':
            if (!currentConnection) {
              throw new Error('Current connection not found')
            }
            const operation = currentConnection.subcriptions.find(
              ({ operationId }) => operationId === message.id
            )
            currentConnection.subcriptions =
              currentConnection.subcriptions.filter(
                ({ operationId }) => operationId !== message.id
              )
            if (operation) {
              for (const pubSubId of operation.pubSubIds) {
                unsubscribeEvent(pubSubId)
              }
            }
            break
        }
      } catch (error) {
        connection.close(4403, 'Forbidden')
      }
    })
    connection.on('close', () => {
      if (currentConnection) {
        const pubSubIds = currentConnection.subcriptions.flatMap(
          ({ pubSubIds }) => pubSubIds
        )
        for (const pubSubId of pubSubIds) {
          unsubscribeEvent(pubSubId)
        }
      }
    })
  })
}
type SocketMessage =
  | {
      type: 'connection_init'
      payload?: Record<string, unknown> | null
    }
  | {
      type: 'connection_ack'
      payload?: Record<string, unknown> | null
    }
  | {
      type: 'ping'
      payload?: Record<string, unknown> | null
    }
  | {
      type: 'pong'
      payload?: Record<string, unknown> | null
    }
  | {
      type: 'subscribe'
      id: string
      payload: {
        operationName?: string | null
        query: string
        variables?: Record<string, unknown> | null
      }
    }
  | {
      type: 'next'
      id: string
      payload: GraphQL.ExecutionResult
    }
  | {
      type: 'error'
      id: string
      payload: GraphQL.GraphQLError[]
    }
  | {
      type: 'complete'
      id: string
    }
