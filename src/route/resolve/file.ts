import { Utilities } from '../../app'
import { gql } from '../graphql'
import { DeepResolvable } from '..'
import { File as GraphQLFile } from '../generated/graphql'

export type File = {
  id: number
  type: string
  url: string
}
export const files: File[] = []
export const schema = gql`
  type File {
    id: Int!
    type: String!
    url: String!
  }
`
export default async (
  utilities: Utilities,
  file: File
): Promise<DeepResolvable<GraphQLFile>> => {
  return {
    id: file.id,
    type: file.type,
    url: file.url,
  }
}
