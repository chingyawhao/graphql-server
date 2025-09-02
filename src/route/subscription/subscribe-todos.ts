import { Method } from '..'
import { gql } from '../graphql'
import { SubscriptionResolvers } from '../generated/graphql'
import resolveToDo, { todos } from '../resolve/todo'

const method: Method<
  SubscriptionResolvers['subscribeToDos'],
  'todo-added' | 'todo-updated' | 'todo-done'
> = {
  operation: gql`
    type Subscription {
      subscribeToDos: [ToDo!]!
    }
  `,
  resolver: (utilities, request, argument) => {
    if (argument.authorization !== 'testing') {
      throw new Error('User not found')
    }
    return todos.map((todo) => resolveToDo(utilities, todo))
  },
  subscriber: {
    'todo-added': () => true,
    'todo-updated': () => true,
    'todo-done': () => true,
  },
}
export default method
