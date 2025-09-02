import requires from 'supertest'
import { File, Buffer } from 'buffer'

import { runTestingApp, destroyTestingApp, TestingApp } from '../..'
import { gql } from '..'

describe('mutation-apollo', () => {
  let app: TestingApp
  let images: File[]

  beforeAll(async () => {
    app = await runTestingApp()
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

  it('should add todo using post with multipart/graphql', async () => {
    const { body } = await requires(app.server)
      .post('/root')
      .set('Content-Type', 'multipart/graphql')
      .set('Authorization', 'testing')
      .field(
        'query',
        gql`
          mutation {
            addToDo(
              title: "Try out apollo"
              text: "Let's do this..."
              files: []
            ) {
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
        `
      )
      .expect(200)

    expect(body?.data).toEqual({
      addToDo: {
        id: expect.any(Number),
        title: 'Try out apollo',
        text: "Let's do this...",
        files: [],
      },
    })
  })

  it('should add todo with files using post with multipart/graphql', async () => {
    const request = requires(app.server)
      .post('/root')
      .set('Content-Type', 'multipart/graphql')
      .set('Authorization', 'testing')
      .field(
        'query',
        gql`
          mutation M($files: [Upload!]!) {
            addToDo(
              title: "Try out attach form data file"
              text: "Let's not fail now"
              files: $files
            ) {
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
        `
      )
    for (const image of images) {
      request.attach('files', Buffer.from(await image.arrayBuffer()), {
        filename: image.name,
        contentType: image.type,
      })
    }
    const { body } = await request.expect(200)

    expect(body?.data).toEqual({
      addToDo: {
        id: expect.any(Number),
        title: 'Try out attach form data file',
        text: "Let's not fail now",
        files: [
          {
            id: expect.any(Number),
            type: 'image/png',
            url: expect.any(String),
          },
          {
            id: expect.any(Number),
            type: 'image/png',
            url: expect.any(String),
          },
        ],
      },
    })
    expect(
      (body?.data.addToDo.files as { id: number }[])
        .map((file) => file.id)
        .filter((id, index, ids) => ids.indexOf(id) === index)
    ).toHaveLength(2)
  })
})
