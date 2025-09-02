import { Method } from '..'
import { gql } from '../graphql'
import { MutationResolvers } from '../generated/graphql'
import { publishEvent } from '../subscription'
import resolveToDo, { todos } from '../resolve/todo'

const method: Method<MutationResolvers['doneToDo']> = {
  operation: gql`
    type Mutation {
      doneToDo(id: Int!): ToDo!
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
    todo.done = true
    publishEvent('todo-done', { doneId: request.id })
    return resolveToDo(utilities, todo)
  },
}
export default method
