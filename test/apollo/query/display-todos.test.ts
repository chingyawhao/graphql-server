import { AddressInfo } from 'net'
import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client'
import { setContext } from '@apollo/client/link/context'
import { createUploadLink } from 'apollo-upload-client'

import { runTestingApp, destroyTestingApp, TestingApp } from '../..'
import { gql } from '..'

describe('query-apollo', () => {
  let app: TestingApp
  let client: ApolloClient<any>

  beforeAll(async () => {
    app = await runTestingApp()
    const address = app.server.address() as AddressInfo
    client = new ApolloClient({
      link: ApolloLink.from([
        setContext(async (_, { headers }) => ({
          headers: { ...headers, Authorization: 'testing' },
        })),
        createUploadLink({
          uri: `http://localhost:${address.port}/root`,
        }),
      ]),
      cache: new InMemoryCache(),
    })
  })
  afterAll(async () => {
    await destroyTestingApp(app)
  })

  it('should display todos using apollo client', async () => {
    const { data } = await client.query({
      query: gql`
        query {
          displayToDos {
            id
            title
            text
            files {
              id
              type
              url
            }
          }
        }
      `,
    })

    expect(data).toEqual({
      displayToDos: [
        {
          __typename: 'ToDo',
          id: 0,
          title: 'Try out subscription',
          text: "Let's go...",
          files: [],
        },
      ],
    })
  })
})
