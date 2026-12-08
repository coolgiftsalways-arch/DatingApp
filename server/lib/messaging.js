import { Message, User } from '../models/index.js';
import { emitToUser } from './realtime.js';
import { pushTo } from './push.js';

// Saves a message in a match and delivers it live + by push.
// People who haven't unlocked chat only learn that a message arrived, not what it says.
export async function deliverMessage(match, sender, text) {
  const msg = await Message.create({ match: match._id, sender: sender._id, body: text });
  match.lastMessage = { body: text, sender: sender._id, at: msg.createdAt };
  await match.save();

  const out = msg.toClient();
  const otherId = match.otherUser(sender._id);
  const other = await User.findById(otherId).select('isPaid');
  emitToUser(sender._id, 'message', out);
  emitToUser(otherId, 'message', other?.isPaid ? out : { ...out, body: '🔒 New message', locked: true, senderName: sender.name });
  pushTo(otherId, other?.isPaid
    ? { title: sender.name, body: text.slice(0, 120), url: '/chat/' + match.id, tag: 'chat-' + match.id }
    : { title: `${sender.name} sent you a message 💬`, body: 'Unlock chat to read it and reply.', url: '/chat/' + match.id, tag: 'chat-' + match.id });
  return out;
}
