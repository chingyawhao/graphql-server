import { Utilities } from '../../app'
import { gql } from '../graphql'
import { DeepResolvable } from '..'
import { ToDo as GraphQLToDo } from '../generated/graphql'
import resolveFile, { files } from './file'

export type ToDo = {
  id: number
  title: string
  text: string
  files: number[]
  done: boolean
}
export const todos: ToDo[] = [
  {
    id: 0,
    title: 'Try out subscription',
    text: "Let's go...",
    files: [],
    done: false,
  },
]
export const schema = gql`
  type ToDo {
    id: Int!
    title: String!
    text: String!
    file: File
    files: [File!]!
    done: Boolean!
  }
`
export default async (
  utilities: Utilities,
  todo: ToDo
): Promise<DeepResolvable<GraphQLToDo>> => {
  return {
    id: todo.id,
    title: todo.title,
    text: todo.text,
    file: () =>
      todo.files.length > 0
        ? resolveFile(utilities, files[todo.files[0]])
        : undefined,
    files: () =>
      todo.files.flatMap((id) => {
        const file = files.find((file) => file.id === id)
        return file ? [resolveFile(utilities, file)] : []
      }),
    done: todo.done,
  }
}
