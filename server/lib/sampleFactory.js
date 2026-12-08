import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { SAMPLE_EMAIL } from './samples.js';

// Makes random sample profiles (test data). Emails end in @demo.test, password: password123.
const NAMES = {
  woman: ['Aisha', 'Priya', 'Neha', 'Sara', 'Riya', 'Ananya', 'Meera', 'Isha', 'Tanya', 'Kavya', 'Zoya', 'Diya', 'Simran', 'Pooja', 'Nisha', 'Aditi', 'Shreya', 'Mahi', 'Tara', 'Kiara', 'Sanya', 'Avni', 'Myra', 'Anika', 'Ira', 'Navya', 'Sneha', 'Ritika', 'Payal', 'Khushi', 'Jhanvi', 'Muskan', 'Aarohi', 'Sakshi', 'Prachi', 'Mehak', 'Tanvi', 'Ishita', 'Nandini', 'Radhika'],
  man: ['Arjun', 'Kabir', 'Rohan', 'Vikram', 'Dev', 'Aditya', 'Ishaan', 'Karan', 'Aarav', 'Siddharth', 'Rahul', 'Varun', 'Nikhil', 'Yash', 'Kunal', 'Aman', 'Harsh', 'Manav', 'Neel', 'Om', 'Vivaan', 'Reyansh', 'Ayaan', 'Krish', 'Dhruv', 'Arnav', 'Parth', 'Shaurya', 'Rudra', 'Atharv', 'Kartik', 'Pranav', 'Sahil', 'Tushar', 'Mihir', 'Jay', 'Raghav', 'Abhay', 'Laksh', 'Veer'],
  other: ['Sam', 'Ari', 'Kiran', 'Noor', 'Rumi', 'Sky', 'Jas', 'Rio'],
};
const CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Pune', 'Chennai', 'Kolkata', 'Ahmedabad', 'Jaipur', 'Lucknow', 'Chandigarh', 'Indore', 'Goa', 'Kochi', 'Noida', 'Gurugram', 'Bhopal', 'Surat', 'Mysuru', 'Nagpur'];
const BIOS = [
  'Chai over coffee. Trekking on weekends.', 'Looking for someone to try new food spots with.', 'Bookworm. Ask me about my plants.',
  'Dance, travel, repeat.', 'Film photography nerd.', 'Beach sunsets and filter coffee.', 'Road trips to the hills, loud playlists.',
  'Board games > clubs.', 'Lazy mornings and long walks.', 'Foodie with a sweet tooth.', 'Gym in the morning, Netflix at night.',
  'Cricket fan. Guitar. Road trips.', 'Weekend trekker.', 'Biryani debates welcome.', 'Football and fish curry.', 'Runner. Half marathons and parathas.',
  'Street food explorer.', 'Dog parent. Will show you 200 photos.', 'Musician. Ask me to play you something.', 'Learning to cook, slowly.',
  'Sunrise person in a sunset world.', 'Netflix recommendations are my love language.', 'Mountains > beaches. Fight me.', 'Final year student, big dreams.',
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const OPPOSITE = { woman: 'men', man: 'women', other: 'everyone' };
let hash;

// opts: { count, gender: 'woman'|'man'|'other'|'mix', interestedIn?, minAge, maxAge, city? }
export async function makeSamples(opts) {
  hash ||= await bcrypt.hash('password123', 10);
  const count = Math.min(50, Math.max(1, Number(opts.count) || 1));
  let minAge = Math.max(18, Number(opts.minAge) || 18);
  let maxAge = Math.min(60, Number(opts.maxAge) || minAge + 7);
  if (maxAge < minAge) [minAge, maxAge] = [maxAge, minAge];
  const docs = [];
  for (let i = 0; i < count; i++) {
    const gender = ['woman', 'man', 'other'].includes(opts.gender) ? opts.gender : pick(['woman', 'man']);
    const name = pick(NAMES[gender]);
    docs.push({
      name, gender,
      interestedIn: ['men', 'women', 'everyone'].includes(opts.interestedIn) ? opts.interestedIn : Math.random() < 0.8 ? OPPOSITE[gender] : 'everyone',
      age: rand(minAge, maxAge),
      city: String(opts.city || '').trim().slice(0, 60) || pick(CITIES),
      bio: pick(BIOS),
      email: `${name.toLowerCase()}.${crypto.randomBytes(3).toString('hex')}@demo.test`,
      passwordHash: hash,
    });
  }
  return User.insertMany(docs);
}

// One hand-made sample profile.
export async function makeOneSample(b, photo) {
  hash ||= await bcrypt.hash('password123', 10);
  const name = String(b.name || '').trim().slice(0, 40);
  if (!name) throw new Error('Give the profile a name');
  const age = Math.round(Number(b.age));
  if (!(age >= 18 && age <= 100)) throw new Error('Age must be 18 or more');
  const gender = ['woman', 'man', 'other'].includes(b.gender) ? b.gender : 'woman';
  return User.create({
    name, age, gender,
    interestedIn: ['men', 'women', 'everyone'].includes(b.interestedIn) ? b.interestedIn : OPPOSITE[gender],
    city: String(b.city || '').trim().slice(0, 60),
    bio: String(b.bio || '').trim().slice(0, 500),
    photo: photo || '',
    email: `${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'sample'}.${crypto.randomBytes(3).toString('hex')}@demo.test`,
    passwordHash: hash,
  });
}

export const isSampleEmail = (e) => SAMPLE_EMAIL.test(e);
