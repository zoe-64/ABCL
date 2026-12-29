interface SocketMock {
  sent: [event: string, ...args: any[]][];
}

declare var blockedRequests: string[];
