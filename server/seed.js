// Adds 40 demo profiles so the swipe deck isn't empty. Password for all: password123
// For every real account: a quarter of the demo users are already matched with you (and sent a first
// message, so you can see the locked chat), and another quarter have liked you, so liking them back
// gives a live "It's a match!". Run again after you sign up. Development data only.
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDB } from './lib/db.js';
import { User, Swipe, Match, Message, Coupon } from './models/index.js';

const people = [
  ['Aisha', 24, 'woman', 'men', 'Mumbai', 'Chai over coffee. Trekking on weekends.'],
  ['Priya', 27, 'woman', 'everyone', 'Bengaluru', 'Product designer, dog mom, bad at karaoke.'],
  ['Neha', 25, 'woman', 'men', 'Delhi', 'Looking for someone to try new food spots with.'],
  ['Sara', 29, 'woman', 'men', 'Pune', 'Bookworm. Ask me about my plants.'],
  ['Riya', 23, 'woman', 'everyone', 'Hyderabad', 'Dance, travel, repeat.'],
  ['Ananya', 26, 'woman', 'men', 'Kolkata', 'Rosogolla loyalist. Film photography nerd.'],
  ['Meera', 28, 'woman', 'men', 'Chennai', 'Carnatic music by day, true crime podcasts by night.'],
  ['Isha', 24, 'woman', 'everyone', 'Ahmedabad', 'Garba champion three years running. Probably.'],
  ['Tanya', 27, 'woman', 'men', 'Gurugram', 'Consultant who actually takes her holidays.'],
  ['Kavya', 25, 'woman', 'men', 'Kochi', 'Beach sunsets and filter coffee.'],
  ['Zoya', 26, 'woman', 'men', 'Lucknow', 'Kebab connoisseur. Poetry on Sundays.'],
  ['Diya', 22, 'woman', 'everyone', 'Jaipur', 'Final year architecture. Sketchbook always in my bag.'],
  ['Simran', 28, 'woman', 'men', 'Chandigarh', 'Road trips to the hills, loud playlists.'],
  ['Pooja', 30, 'woman', 'men', 'Indore', 'Doctor. Will remind you to drink water.'],
  ['Nisha', 25, 'woman', 'men', 'Goa', 'Scuba instructor. The ocean is my office.'],
  ['Aditi', 27, 'woman', 'everyone', 'Noida', 'Startup marketer. Board games > clubs.'],
  ['Shreya', 24, 'woman', 'men', 'Bhopal', 'Lakes, lazy mornings and long walks.'],
  ['Mahi', 26, 'woman', 'men', 'Surat', 'Foodie with a sweet tooth. Swimming fan.'],
  ['Tara', 29, 'woman', 'men', 'Mysuru', 'Yoga teacher, chai lover, terrible singer.'],
  ['Kiara', 23, 'woman', 'everyone', 'Mumbai', 'Theatre kid who grew up. Mostly.'],
  ['Arjun', 26, 'man', 'women', 'Mumbai', 'Gym in the morning, Netflix at night.'],
  ['Kabir', 28, 'man', 'women', 'Bengaluru', 'Software engineer who cooks a mean biryani.'],
  ['Rohan', 25, 'man', 'everyone', 'Delhi', 'Cricket fan. Guitar. Road trips.'],
  ['Vikram', 30, 'man', 'women', 'Chennai', 'Photographer. Will take your Instagram pics.'],
  ['Dev', 24, 'man', 'women', 'Jaipur', 'Startup life. Big on sunsets.'],
  ['Aditya', 27, 'man', 'women', 'Pune', 'Weekend trekker. Sahyadri is my second home.'],
  ['Ishaan', 25, 'man', 'women', 'Hyderabad', 'Biryani debates welcome. Hyderabadi wins.'],
  ['Karan', 29, 'man', 'women', 'Gurugram', 'Finance by day, stand-up open mics by night.'],
  ['Aarav', 23, 'man', 'everyone', 'Kolkata', 'Football, fish curry and Feluda.'],
  ['Siddharth', 28, 'man', 'women', 'Kochi', 'Marine engineer. Tells good sea stories.'],
  ['Rahul', 26, 'man', 'women', 'Ahmedabad', 'Chartered accountant who can actually dance.'],
  ['Varun', 31, 'man', 'women', 'Chandigarh', 'Runner. Half marathons and parathas.'],
  ['Nikhil', 27, 'man', 'women', 'Indore', 'Street food tour guide in the making.'],
  ['Yash', 24, 'man', 'everyone', 'Goa', 'Surfing, sunsets, slow living.'],
  ['Kunal', 29, 'man', 'women', 'Noida', 'Product manager. Dog dad to a golden retriever.'],
  ['Aman', 26, 'man', 'women', 'Lucknow', 'Shayari and long drives.'],
  ['Harsh', 25, 'man', 'women', 'Surat', 'Diamond business, simple guy.'],
  ['Manav', 28, 'man', 'women', 'Bhopal', 'Architect. I notice nice buildings, and nice people.'],
  ['Neel', 27, 'man', 'women', 'Mysuru', 'Cyclist and coffee roaster.'],
  ['Om', 24, 'man', 'everyone', 'Mumbai', 'Musician. Ask me to play you something.'],
];

await connectDB();
const passwordHash = await bcrypt.hash('password123', 10);

for (const [name, age, gender, interestedIn, city, bio] of people) {
  await User.updateOne(
    { email: name.toLowerCase() + '@demo.test' },
    { $setOnInsert: { name, age, gender, interestedIn, city, bio, passwordHash } },
    { upsert: true }
  );
}

const demo = await User.find({ email: /@demo\.test$/ }).sort({ email: 1 });
const real = await User.find({ email: { $not: /@demo\.test$/ } });
const openers = [
  'Hey! Your profile made me smile 😊',
  'Hi! We should totally grab chai sometime ☕',
  'Okay, I have to ask about your bio 😄',
  'Hey there! How is your week going?',
  'Hi! Any good food spots you would recommend?',
];
let made = 0;
const WANT = { men: ['man'], women: ['woman'], everyone: ['man', 'woman', 'other'] };
const LABEL = { man: 'men', woman: 'women', other: 'everyone' };
for (const r of real) {
  // Only demo users who are this person's type, and who'd be interested in them.
  const fits = demo.filter((d) => WANT[r.interestedIn]?.includes(d.gender) && ['everyone', LABEL[r.gender]].includes(d.interestedIn));
  for (const [i, d] of fits.entries()) {
    const like = (swiper, target) => Swipe.updateOne({ swiper, target }, { liked: true }, { upsert: true });
    if (i % 4 === 0) {
      // Already matched, with a first message from them.
      await like(d._id, r._id);
      await like(r._id, d._id);
      const pairKey = Match.pairKeyFor(d._id, r._id);
      if (await Match.exists({ pairKey })) continue;
      const m = await Match.create({ users: [d._id, r._id].sort((a, b) => String(a).localeCompare(String(b))), pairKey });
      const msg = await Message.create({ match: m._id, sender: d._id, body: openers[(i / 4) % openers.length] });
      m.lastMessage = { body: msg.body, sender: d._id, at: msg.createdAt };
      await m.save();
      made++;
    } else if (i % 4 === 1) {
      // Liked you: like them back while swiping to see "It's a match!".
      await like(d._id, r._id);
    }
  }
}

// A test coupon: 50% off everything.
await Coupon.updateOne({ code: 'LAUNCH50' }, { $setOnInsert: { percentOff: 50 } }, { upsert: true });

console.log(`Seeded ${people.length} demo profiles (password: password123), ${made} new matches for ${real.length} real account(s). Test coupon: LAUNCH50 (50% off).`);
if (!real.length) console.log('Tip: sign up, then run "npm run seed" again so demo users match with you.');
await mongoose.disconnect();
