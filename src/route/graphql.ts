import * as GraphQL from 'graphql'

export const gql = (
  strings: TemplateStringsArray,
  ...values: (string | number | boolean | null | undefined)[]
): GraphQL.DocumentNode => {
  const source = strings.reduce(
    (result, string, index) => result + string + (values[index] ?? ''),
    ''
  )
  try {
    return GraphQL.parse(source)
  } catch (error) {
    console.error('GraphQL Error: ', source)
    throw error
  }
}

const extractSource = (location: GraphQL.Location) =>
  location.source.body.slice(location.start, location.end)

export const extractSchemaSource = (nodes: GraphQL.DocumentNode[]) =>
  nodes
    .flatMap((node) =>
      node.definitions.flatMap((definition) =>
        definition.kind === GraphQL.Kind.INPUT_OBJECT_TYPE_DEFINITION ||
        definition.kind === GraphQL.Kind.ENUM_TYPE_DEFINITION ||
        definition.kind === GraphQL.Kind.UNION_TYPE_DEFINITION ||
        definition.kind === GraphQL.Kind.SCALAR_TYPE_DEFINITION ||
        (definition.kind === GraphQL.Kind.OBJECT_TYPE_DEFINITION &&
          !['Query', 'Mutation', 'Subscription'].includes(
            definition.name.value
          ))
          ? definition.loc
            ? [extractSource(definition.loc)]
            : []
          : []
      )
    )
    .join('\n')

export const extractOperationSource = (
  nodes: GraphQL.DocumentNode[],
  type: 'Query' | 'Mutation' | 'Subscription'
) =>
  nodes
    .flatMap((node) =>
      node.definitions.flatMap((definition) =>
        definition.kind === GraphQL.Kind.OBJECT_TYPE_DEFINITION &&
        definition.name.value === type
          ? definition.fields?.flatMap((field) =>
              field.loc ? [extractSource(field.loc)] : []
            )
          : []
      )
    )
    .join('\n')
