# SparkMatch (MERN)

A swipe-to-match dating site. Anyone can sign up, make a profile, swipe and match for free.
**Chatting is locked until the user pays ₹299 once** (Razorpay: UPI, cards, netbanking, wallets).
It installs on phones like an app (PWA) and sends push notifications for matches and messages.

| Layer | Tech |
|---|---|
| **M**ongoDB | Database, via Mongoose (`server/models`) |
| **E**xpress | REST API (`server/routes`) + Socket.IO for live chat |
| **R**eact | Frontend, built with Vite (`client/src`) |
| **N**ode.js | Runs the server (v22.12 or newer) |

## 1. Get a MongoDB database (pick one)

**Option A: MongoDB Atlas (free, nothing to install, recommended)**
1. Sign up at https://www.mongodb.com/cloud/atlas and create a free **M0** cluster.
2. *Database Access* → add a user with a password.
3. *Network Access* → *Add IP Address* → *Allow access from anywhere* (or your IP).
4. *Connect* → *Drivers* → copy the connection string. It looks like
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/`. Add the database name `sparkmatch` after the `/`.

**Option B: MongoDB on your PC**
Install *MongoDB Community Server* from https://www.mongodb.com/try/download/community (tick "Install as a service").
Your connection string is `mongodb://127.0.0.1:27017/sparkmatch`.

## 2. Run it

```bash
npm install
```
Always run npm commands from the main folder: `npm install` there also installs `server/` and `client/`
(each has its own `node_modules`, so it works on any drive, including USB/exFAT).

Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` (and `JWT_SECRET`). Then:
```bash
npm run seed
npm run dev
```
Open **http://localhost:5173**. `npm run dev` starts both the API (port 5000) and the React app (port 5173).

Without Razorpay keys, payments run in **demo mode**: "Pay ₹299" unlocks chat without charging.
Demo mode switches off automatically when `NODE_ENV=production`.

**Testing matches:** sign up, run `npm run seed` again and refresh. Half the demo profiles have now
liked you, so liking them back gives an instant match. Demo logins: `aisha@demo.test` … password `password123`.

## 3. Production

```bash
npm install
npm run build
npm start
```
`npm run build` builds React into `client/dist`; `npm start` runs Express, which then serves the site and API
together on one port. In `server/.env` set `NODE_ENV=production`, a strong `JWT_SECRET`, your Atlas
`MONGODB_URI`, Razorpay live keys, and fixed `VAPID_*` keys. Host on Render, Railway or a VPS with HTTPS.

## Browsing without an account

Visitors land on the swipe screen and can browse profiles (name, age, city, bio, photo only) with a
"Show me" filter. **Pass** shows the next person; **Like** opens signup ("Sign up to like Aisha"), and the
like is applied as soon as they create an account or log in, so it can turn straight into a match.
Every 10 profiles a "Create a free account" prompt appears. The public `/api/browse` endpoint is
rate-limited (30 requests/minute per visitor), and login/signup are limited to 20 tries per 15 minutes.

## How the paywall works

| Free | After ₹299 |
|---|---|
| Sign up, profile, photo | Everything free, plus: |
| Swipe & get matches | Read all messages |
| See *that* you got a message (🔒) | Send messages, real-time |

The lock is enforced on the server: the messages API returns `402 Payment Required`, the chat socket refuses
to send for unpaid users, and unpaid users receive `🔒 New message` instead of the text.

Payment flow: server creates a Razorpay order → Razorpay Checkout opens → server checks Razorpay's HMAC
signature before unlocking. The webhook (`/api/pay/webhook`) also unlocks if the user closes the tab early.

## Install as an app (PWA)

- **Android/desktop Chrome:** an *Install* banner appears on the Discover screen.
- **iPhone (Safari, iOS 16.4+):** Share → *Add to Home Screen* (the site shows these steps).
- **Notifications:** Profile → Notifications → Turn on (iPhone: after installing). Needs HTTPS in production.

## Project layout

```
server/
  index.js          Express app, Socket.IO, serves client/dist in production
  config.js         settings from server/.env
  models/           Mongoose schemas: User, Swipe, Match, Message, Payment, PushSub, Setting
  routes/           auth, profile, discover+swipe, matches, pay (Razorpay), push
  lib/              chat (Socket.IO), push notifications, payments, auth cookies
  seed.js           demo profiles
client/
  src/pages/        AuthPage, Discover, Matches, Chat, Profile
  src/components/   Paywall, MatchModal, InstallBanner, BottomNav, ...
  src/AppContext.jsx  logged-in user, socket, toasts
  src/pwa.js        install + push helpers
  public/           sw.js (service worker), manifest, icons, offline page
```

## Before real users join

- [ ] Report/block users and a moderation process; photo moderation
- [ ] Email verification and rate limiting on login/signup (e.g. `express-rate-limit`)
- [ ] Privacy policy, terms, refund policy, contact page (Razorpay requires these)
- [ ] Move photo uploads to Cloudinary/S3 (`server/uploads` is wiped on most hosts when they redeploy)
- [ ] Atlas backups on
