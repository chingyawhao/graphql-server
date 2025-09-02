import { AddressInfo } from 'net'
import WebSocket from 'ws'
import { ApolloClient, ApolloLink, InMemoryCache, split } from '@apollo/client'
import { getMainDefinition } from '@apollo/client/utilities'
import { setContext } from '@apollo/client/link/context'
import { GraphQLWsLink } from '@apollo/client/link/subscriptions'
import { createUploadLink } from 'apollo-upload-client'
import { createClient } from 'graphql-ws'

import { runTestingApp, destroyTestingApp, TestingApp } from '../..'
import { gql } from '..'

describe('subscription-apollo', () => {
  let app: TestingApp
  let client1: ApolloClient<any>
  let client2: ApolloClient<any>

  beforeAll(async () => {
    app = await runTestingApp()
    const address = app.server.address() as AddressInfo
    Object.assign(global, { WebSocket })
    const createApolloClient = () =>
      new ApolloClient({
        link: split(
          ({ query }) => {
            const definition = getMainDefinition(query)
            return (
              definition.kind === 'OperationDefinition' &&
              definition.operation === 'subscription'
            )
          },
          new GraphQLWsLink(
            createClient({
              url: `ws://localhost:${address.port}/root`,
              connectionParams: {
                Authorization: 'testing',
              },
            })
          ),
          ApolloLink.from([
            setContext(async (_, { headers }) => ({
              headers: { ...headers, Authorization: 'testing' },
            })),
            createUploadLink({
              uri: `http://localhost:${address.port}/root`,
            }),
          ])
        ),
        cache: new InMemoryCache(),
      })
    client1 = createApolloClient()
    client2 = createApolloClient()
  })
  afterAll(async () => {
    client1.stop()
    client2.stop()
    await destroyTestingApp(app)
  })

  it('should subscribe to todo changes using apollo client', async () => {
    const subscribeNext1 = jest.fn((x) => {})
    const subscribeNext2 = jest.fn((x) => {})
    const observable1 = client1.subscribe({
      query: gql`
        subscription S {
          subscribeToDos {
            id
            title
            text
            files {
              id
              type
              url
            }
            done
          }
        }
      `,
    })
    const subscription1 = observable1.subscribe({ next: subscribeNext1 })
    const observable2 = client2.subscribe({
      query: gql`
        subscription S {
          subscribeToDos {
            id
            title
            text
            files {
              id
              type
              url
            }
            done
          }
        }
      `,
    })
    const subscription2 = observable2.subscribe({ next: subscribeNext2 })

    await new Promise((resolve) => setTimeout(resolve, 1000))
    await client1.mutate({
      mutation: gql`
        mutation M($id: Int!, $text: String!) {
          updateToDo(id: $id, text: $text) {
            id
          }
        }
      `,
      variables: {
        id: 0,
        text: 'Updating todo to test subscription',
      },
    })

    await new Promise((resolve) => setTimeout(resolve, 1000))
    await client1.mutate({
      mutation: gql`
        mutation M($id: Int!, $text: String!) {
          updateToDo(id: $id, text: $text) {
            id
          }
        }
      `,
      variables: {
        id: 0,
        text: 'Updating todo to test subscription again',
      },
    })

    await new Promise((resolve) => setTimeout(resolve, 1000))
    await client1.mutate({
      mutation: gql`
        mutation M($id: Int!) {
          doneToDo(id: $id) {
            id
          }
        }
      `,
      variables: {
        id: 0,
      },
    })

    await new Promise((resolve) => setTimeout(resolve, 1000))
    const mapOutData = (argument: any) => argument[0]['data']['subscribeToDos']
    const expectedDatum = [
      [
        {
          __typename: 'ToDo',
          id: 0,
          title: 'Try out subscription',
          text: "Let's go...",
          files: [],
          done: false,
        },
      ],
      [
        {
          __typename: 'ToDo',
          id: 0,
          title: 'Try out subscription',
          text: 'Updating todo to test subscription',
          files: [],
          done: false,
        },
      ],
      [
        {
          __typename: 'ToDo',
          id: 0,
          title: 'Try out subscription',
          text: 'Updating todo to test subscription again',
          files: [],
          done: false,
        },
      ],
      [
        {
          __typename: 'ToDo',
          id: 0,
          title: 'Try out subscription',
          text: 'Updating todo to test subscription again',
          files: [],
          done: true,
        },
      ],
    ]
    expect(subscribeNext1.mock.calls.map(mapOutData)).toEqual(expectedDatum)
    expect(subscribeNext2.mock.calls.map(mapOutData)).toEqual(expectedDatum)

    subscription1.unsubscribe()
    subscription2.unsubscribe()
    await new Promise((resolve) => setTimeout(resolve, 1000))
  })
})
