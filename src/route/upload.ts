import * as fs from 'fs'
import { GraphQLScalarType } from 'graphql'
import { gql } from './graphql'

export type Upload = {
  name: string
  type: string
  buffer: Buffer
}
export const schema = gql`
  scalar Upload
`
export default new GraphQLScalarType({
  name: 'Upload',
  description: 'Upload scalar type',
  parseValue: (value: any) => {
    const buffer = fs.readFileSync(value.path)
    return {
      name: value.originalFilename,
      type: value.headers.contentType,
      buffer,
    }
  },
})
