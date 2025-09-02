import * as GraphQL from 'graphql'

export const gql = (
  strings: TemplateStringsArray,
  ...values: (string | number | boolean | null | undefined)[]
): string => {
  const source = strings.reduce(
    (result, string, index) => result + string + (values[index] ?? ''),
    ''
  )
  try {
    GraphQL.parse(source)
    return source
  } catch (error) {
    console.error('GraphQL Error: ', source)
    throw error
  }
}
