import { Method } from '..'
import { gql } from '../graphql'
import { MutationResolvers } from '../generated/graphql'
import { Upload } from '../upload'
import { publishEvent } from '../subscription'
import resolveToDo, { todos } from '../resolve/todo'
import { saveToDoFiles } from './add-todo'

const method: Method<MutationResolvers['updateToDo']> = {
  operation: gql`
    type Mutation {
      updateToDo(id: Int!, title: String, text: String, files: [Upload!]): ToDo!
    }
  `,
  resolver: async (utilities, request, argument) => {
    if (argument.authorization !== 'testing') {
      throw new Error('User not found')
    }
    const todo = todos.find((todo) => todo.id === request.id)
    if (!todo) {
      throw new Error('Todo not found')
    }
    if (request.title) {
      todo.title = request.title
    }
    if (request.text) {
      todo.text = request.text
    }
    if (request.files) {
      const addedFiles = await saveToDoFiles(todo.id, request.files)
      todo.files = addedFiles.map((file) => file.id)
    }
    publishEvent('todo-updated', { updatedId: request.id })
    return resolveToDo(utilities, todo)
  },
}
export default method
