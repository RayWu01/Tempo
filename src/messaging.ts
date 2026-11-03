import type { ClientMessage, ServerMessage } from './shared/types'

export function send(message: ClientMessage): Promise<ServerMessage> {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(message, (response) => {
        const err = chrome.runtime.lastError
        if (err) {
          reject(new Error(err.message))
          return
        }
        if (!response) {
          reject(new Error('Extension not responding. Reload it at chrome://extensions'))
          return
        }
        resolve(response as ServerMessage)
      })
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Could not connect to extension'))
    }
  })
}
