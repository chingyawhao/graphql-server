import * as fs from 'fs'
import * as path from 'path'
import { Method } from '..'
import { gql } from '../graphql'
import { MutationResolvers } from '../generated/graphql'
import { Upload } from '../upload'
import { publishEvent } from '../subscription'
import resolveToDo, { todos } from '../resolve/todo'
import { files } from '../resolve/file'

export const saveToDoFiles = async (toDoId: number, uploads: Upload[]) => {
  const folder = path.join('public', 'todo', toDoId.toString())
  const absoluteFolder = path.join(__dirname, '..', '..', folder)
  let addedFiles: typeof files = []
  if (uploads.length > 0 && !fs.existsSync(absoluteFolder)) {
    fs.mkdirSync(absoluteFolder, {
      recursive: true,
    })
  }
  const newFiles = await Promise.all(
    uploads.map(
      (file) =>
        new Promise<{ type: string; url: string }>(async (resolve, reject) => {
          let name = file.name
          const ext = file.type.split('/')[1]
          if (ext && !name.endsWith(`.${ext}`)) {
            name += `.${ext}`
          }
          fs.writeFile(
            path.join(absoluteFolder, name),
            file.buffer,
            (error) => {
              if (error) reject(error)
              else
                resolve({
                  type: file.type ?? 'unknown',
                  url: `/${path.join(folder, name)}`,
                })
            }
          )
        })
    )
  )
  for (const newFile of newFiles) {
    const id = Math.max(-1, ...files.map((file) => file.id)) + 1
    const file = { id, ...newFile }
    addedFiles.push(file)
    files.push(file)
  }
  return addedFiles
}

const method: Method<MutationResolvers['addToDo']> = {
  operation: gql`
    type Mutation {
      addToDo(title: String!, text: String!, files: [Upload!]!): ToDo!
    }
  `,
  resolver: async (utilities, request, argument) => {
    if (argument.authorization !== 'testing') {
      throw new Error('User not found')
    }
    const id = Math.max(-1, ...todos.map((todo) => todo.id)) + 1
    const addedFiles = await saveToDoFiles(id, request.files)
    const todo = {
      id,
      title: request.title,
      text: request.text,
      files: addedFiles.map((file) => file.id),
      done: false,
    }
    todos.push(todo)
    publishEvent('todo-added', { addedId: id })
    return resolveToDo(utilities, todo)
  },
}
export default method
