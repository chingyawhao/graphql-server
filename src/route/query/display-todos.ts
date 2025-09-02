import { Method } from '..'
import { gql } from '../graphql'
import { QueryResolvers } from '../generated/graphql'
import resolveToDo, { todos } from '../resolve/todo'

const method: Method<QueryResolvers['displayToDos']> = {
  operation: gql`
    type Query {
      displayToDos: [ToDo!]!
    }
  `,
  resolver: (utilities, request, argument) => {
    if (argument.authorization !== 'testing') {
      throw new Error('User not found')
    }
    return todos.map((todo) => resolveToDo(utilities, todo))
  },
}
export default method
