import { AddressInfo } from 'net'
import { File, Buffer } from 'buffer'
import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client'
import { setContext } from '@apollo/client/link/context'
import { createUploadLink } from 'apollo-upload-client'

import { runTestingApp, destroyTestingApp, TestingApp } from '../..'
import { gql } from '..'

describe('mutation-apollo', () => {
  let app: TestingApp
  let client: ApolloClient<any>
  let images: File[]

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
    images = await Promise.all(
      [
        {
          name: 'Spongebob.png',
          type: 'image/png',
          url: 'https://upload.wikimedia.org/wikipedia/en/thumb/3/3b/SpongeBob_SquarePants_character.svg/1200px-SpongeBob_SquarePants_character.svg.png',
        },
        {
          name: 'Patrick.png',
          type: 'image/png',
          url: 'https://upload.wikimedia.org/wikipedia/en/thumb/3/33/Patrick_Star.svg/1200px-Patrick_Star.svg.png',
        },
      ].map(async (file) => {
        const blob = await fetch(file.url, { method: 'GET' })
          .then((response) => response.arrayBuffer())
          .then((arrayBuffer) => Buffer.from(arrayBuffer))
          .then((buffer) => new File([buffer], file.name, { type: file.type }))
        return blob
      })
    )
  })
  afterAll(async () => {
    await destroyTestingApp(app)
  })

  it('should add todo using apollo client', async () => {
    const { data } = await client.mutate({
      mutation: gql`
        mutation M($title: String!, $text: String!) {
          addToDo(title: $title, text: $text, files: []) {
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
      variables: {
        title: 'Try out apollo',
        text: "Let's do this...",
      },
    })

    expect(data).toEqual({
      addToDo: {
        __typename: 'ToDo',
        id: expect.any(Number),
        title: 'Try out apollo',
        text: "Let's do this...",
        files: [],
      },
    })
  })

  it('should add todo with files using apollo client', async () => {
    const { data } = await client.mutate({
      mutation: gql`
        mutation M($title: String!, $text: String!, $files: [Upload!]!) {
          addToDo(title: $title, text: $text, files: $files) {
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
      variables: {
        title: 'Try out apollo upload link',
        text: "Let's not fail now",
        files: images,
      },
    })

    expect(data).toEqual({
      addToDo: {
        __typename: 'ToDo',
        id: expect.any(Number),
        title: 'Try out apollo upload link',
        text: "Let's not fail now",
        files: [
          {
            __typename: 'File',
            id: expect.any(Number),
            type: 'image/png',
            url: expect.any(String),
          },
          {
            __typename: 'File',
            id: expect.any(Number),
            type: 'image/png',
            url: expect.any(String),
          },
        ],
      },
    })
  })
})
