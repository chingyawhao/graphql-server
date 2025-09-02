import requires from 'supertest'

import { runTestingApp, destroyTestingApp, TestingApp } from '../..'
import { gql } from '..'

describe('display-todos', () => {
  let app: TestingApp

  beforeAll(async () => {
    app = await runTestingApp()
  })
  afterAll(async () => {
    await destroyTestingApp(app)
  })

  it('should display todos using post with multipart/graphql', async () => {
    const { body } = await requires(app.server)
      .post('/root')
      .set('Content-Type', 'multipart/graphql')
      .set('Authorization', 'testing')
      .field(
        'query',
        gql`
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
        `
      )
      .expect(200)

    expect(body?.data).toEqual({
      displayToDos: [
        {
          id: 0,
          title: 'Try out subscription',
          text: "Let's go...",
          files: [],
        },
      ],
    })
  })
})
