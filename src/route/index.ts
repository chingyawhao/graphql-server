import * as GraphQL from 'graphql'
import { Utilities } from '../app'
import { SubscriptionEvent, SubscriptionMethod } from './subscription'
import { schema as uploadSchema } from './upload'
import { schema as todoSchema } from './resolve/todo'
import { schema as fileSchema } from './resolve/file'
import displayToDos from './query/display-todos'
import addToDo from './mutation/add-todo'
import updateToDo from './mutation/update-todo'
import doneToDo from './mutation/done-todo'
import subscribeToDos from './subscription/subscribe-todos'
import {
  QueryResolvers,
  MutationResolvers,
  SubscriptionResolvers,
} from './generated/graphql'

type FieldResolverUnion =
  | QueryResolvers[keyof QueryResolvers]
  | MutationResolvers[keyof MutationResolvers]
  | SubscriptionResolvers[keyof SubscriptionResolvers]
export type Methods = {
  path: string
  schemas: GraphQL.DocumentNode[]
  operations: Method<FieldResolverUnion>[]
}

export type Resolvable<T> = T | Promise<T> | (() => T) | (() => Promise<T>)
export type DeepResolvable<T> =
  T extends Array<infer U>
    ? Resolvable<DeepResolvable<U>[]>
    : T extends object
      ? Resolvable<{ [K in keyof T]: DeepResolvable<T[K]> }>
      : Resolvable<T>

type ExtractResolverFn<T> = T extends (...args: infer A) => infer R
  ? (...args: A) => R
  : T extends { resolve: (...args: infer A) => infer R }
    ? (...args: A) => R
    : T extends { subscribe: (...args: infer A) => infer R }
      ? (...args: A) => R
      : never
type ArgsAndContextOf<T> =
  ExtractResolverFn<NonNullable<T>> extends (
    parent: infer P,
    args: infer A,
    context: infer C,
    info: GraphQL.GraphQLResolveInfo
  ) => infer R
    ? { parent: P; args: A; context: C }
    : never
type ReturnOf<T> =
  ExtractResolverFn<NonNullable<T>> extends (...a: any[]) => infer R ? R : never
export type Method<
  Resolver extends FieldResolverUnion | undefined,
  EventType extends SubscriptionEvent['type'] | undefined = undefined,
> = EventType extends SubscriptionEvent['type']
  ? {
      operation: GraphQL.DocumentNode
      resolver: (
        utilities: Utilities,
        request: ArgsAndContextOf<NonNullable<Resolver>>['args'],
        argument: { authorization: string }
      ) => DeepResolvable<ReturnOf<Resolver>>
      subscriber: SubscriptionMethod<
        ArgsAndContextOf<NonNullable<Resolver>>['args'],
        EventType
      >
    }
  : {
      operation: GraphQL.DocumentNode
      resolver: (
        utilities: Utilities,
        request: ArgsAndContextOf<NonNullable<Resolver>>['args'],
        argument: { authorization: string; userAgent: string }
      ) => DeepResolvable<ReturnOf<Resolver>>
    }
export type Route<Request extends Record<string, any>, Response> =
  | {
      type: 'get'
      path: string
      resolver: (utilities: Utilities) => PromiseLike<Response> | Response
    }
  | {
      type: 'post'
      path: string
      resolver: (
        utilities: Utilities,
        request: Request
      ) => PromiseLike<Response> | Response
    }
export const graphMethods: Methods = {
  path: '/root',
  schemas: [uploadSchema, todoSchema, fileSchema],
  operations: [displayToDos, addToDo, updateToDo, doneToDo, subscribeToDos],
}
export const routes: Route<any, any>[] = []
type RouteDetail = {
  paths: string[]
  utilities: Utilities
  authorization?: string
}

const reportError = async (
  error: Error,
  { paths, utilities, authorization }: RouteDetail
) => {
  console.error(paths.map((path) => `\`${path}\`\n`) + error.message)
}
export const convertBody = (body: any, detail: RouteDetail): any => {
  if (body === undefined || body === null) {
    return undefined
  } else if (body instanceof Error) {
    if (ENV === 'production') {
      reportError(body, detail)
    }
    return body
  } else if (Array.isArray(body)) {
    return body.map((item) => convertBody(item, detail))
  } else if (typeof body === 'object') {
    return Object.keys(body).reduce(
      (converted, key) => ({
        ...converted,
        [key]: convertBody(body[key], detail),
      }),
      {}
    )
  } else {
    return body
  }
}
