import { PubSub } from 'graphql-subscriptions'

const pubsub = new PubSub()

export type SubscriptionEvent =
  | {
      type: 'todo-added'
      payload: {
        addedId: number
      }
    }
  | {
      type: 'todo-updated'
      payload: {
        updatedId: number
      }
    }
  | {
      type: 'todo-done'
      payload: {
        doneId: number
      }
    }

export type SubscriptionMethod<
  Request,
  EventType extends SubscriptionEvent['type'],
> = {
  [Type in EventType]: (
    request: Request,
    payload: Extract<SubscriptionEvent, { type: Type }>['payload']
  ) => boolean
}

export const publishEvent = <Event extends SubscriptionEvent>(
  name: Event['type'],
  payload: Event['payload']
) => pubsub.publish(name, payload)

export const subscribeEvent = <Event extends SubscriptionEvent>(
  name: Event['type'],
  onPayload: (payload: Event['payload']) => void
) => pubsub.subscribe(name, onPayload)

export const unsubscribeEvent = pubsub.unsubscribe
