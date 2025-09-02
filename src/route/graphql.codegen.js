/**
 * @type {import('@graphql-codegen/cli').CodegenConfig}
 */
module.exports = {
  overwrite: true,
  schema: [`src/route/**/*.{ts,tsx}`],
  generates: {
    [`src/route/generated/graphql.ts`]: {
      plugins: ['typescript', 'typescript-resolvers'],
    },
  },
}
