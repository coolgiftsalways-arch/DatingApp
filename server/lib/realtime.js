// Holds the Socket.IO server so routes can send live events.
let io = null;

export const setIO = (server) => { io = server; };
export const emitToUser = (userId, event, data) => io?.to('user:' + String(userId)).emit(event, data);
