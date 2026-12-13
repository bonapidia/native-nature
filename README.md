# Native Nature

Native plants, wildlife, and invasive species, anywhere on Earth.

| Tab | What it does |
|---|---|
| **World Map** | Tap anywhere or search a city to see its native plants, native wildlife, and introduced/invasive species (iNaturalist). |
| **Photo ID** | Identify a plant or animal from a photo. Plants: Pl@ntNet. Animals: Claude. Shows if it's native or invasive where you are. |
| **In Bloom Now** | Plants photographed flowering within 50 km of you in the last 30 days. |
| **Identify a Species** | Search by name for photos, facts, and native status. |
| **Guided ID Key** | Yes/no questions that narrow down what you saw, then show matching species near you. |
| **My Plants** | Photograph a plant you grow: it's identified, gets a care plan and a watering schedule (warm and cool season), and every weekend asks for a check-in photo to judge sunlight and water. Calendar reminders included. |
| **Yard Planner** | Tell it about your family (kids, pets) and yard (sun, space, what you want to attract), and it suggests native plants to buy, plus invasive ones to avoid. |
| **Camera Record** | Your sightings log, saved in your browser. Export to CSV. |

The numbers at the top are **totals from everyone** using the site: each person's (or device's) Camera Record summary is stored with Netlify Blobs (built in, no setup) and added together. When sign-in is turned on, only signed-in people add to the totals.

The site asks for your location once (or you can type a city) and remembers it in your browser.

## Works offline

- It can be installed like an app ("Add to Home Screen" on phones, the install icon in Chrome's address bar on computers).
- While it's open and online, it **auto-saves your area every 2 minutes** (species lists and flowers), and does a **full save** (Guided ID Key, photos, and the map around you) when your location changes or once a day. There's also a **Save my area now** button.
- Offline, these keep working with your saved area: **World Map, In Bloom Now, Guided ID Key, Identify a Species (saved species), Camera Record**.
- **Photo ID** needs the internet (Claude and Pl@ntNet run online). Photos taken offline are saved and identified automatically when you're back online.
- **Yard Planner** needs the internet; your last plant list stays visible offline.

**No API keys are stored in this code.** They go in Netlify's settings, so this repo is safe to keep on GitHub.

## Put it online

1. In Netlify, choose **Add new project → Import an existing project → GitHub**, then pick this repo. Leave the build settings as they are and click **Deploy**.
2. Open **Site configuration → Environment variables → Add a variable** and add:

   | Key | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | your Claude key (starts with `sk-ant-`) |
   | `PLANTNET_API_KEY` | your Pl@ntNet key (starts with `2b10`), optional |

3. Go to **Deploys → Trigger deploy → Deploy site**.
4. Optional: under **Site configuration → Change site name**, rename it to `native-nature`.
5. If you use Pl@ntNet, add your site address (e.g. `native-nature.netlify.app`) under **Authorized domains** at my.plantnet.org.

To change the site later, update the code on GitHub and Netlify redeploys on its own.

## Keep your credits safe

- Never paste a key into any file in this repo.
- Anyone with your site link can use it. Share it only with people you trust.
- Set a monthly spend limit at console.anthropic.com (Settings → Limits).

## If something goes wrong

| What you see | What to do |
|---|---|
| "No Claude API key yet" | Add `ANTHROPIC_API_KEY` in Netlify, then trigger a deploy. |
| "key ... was rejected" | The key was copied wrong. Copy it again in full. |
| "out of credit" | Add credit at console.anthropic.com. |
| "took too long" | Add a variable `CLAUDE_MODEL` = `claude-haiku-5-5`, then redeploy. |

## What's inside

```
public/index.html            the website
netlify/functions/
  identify.mjs               Claude: plant or animal + first ID
  plantnet.mjs               Pl@ntNet plant ID
  describe.mjs               Claude: facts about the Pl@ntNet species
lib/shared.mjs               shared helpers
lib/keys.mjs                 placeholders only (keys go in Netlify)
netlify.toml
```


## Google sign-in and syncing (optional, free)

Signing in with Google syncs **My Plants, Camera Record, your location and Yard Planner answers** across devices.
Once you set `FIREBASE_PROJECT_ID` in Netlify, **only signed-in people can use Photo ID, My Plants, and the Yard Planner**, so strangers can't spend your Claude credits.
Until you set it up, the site works like before with no sign-in button.

1. Go to **console.firebase.google.com** → **Create a project** (any name, e.g. `native-nature`). You can turn Google Analytics off.
2. **Build → Authentication → Get started → Google → Enable → Save.**
3. **Authentication → Settings → Authorized domains → Add domain:** your Netlify address (e.g. `native-nature.netlify.app`).
4. **Build → Firestore Database → Create database** → pick a location near you → **Start in production mode**.
5. **Firestore → Rules**, replace everything with the rules below, then **Publish**.
6. **Project settings (gear) → Your apps → Web (`</>`)** → register an app → copy `apiKey`, `authDomain`, `projectId` and `appId` into **`public/firebase-config.js`**. These values are meant to be public; your data is protected by the rules.
7. In **Netlify → Environment variables**, add `FIREBASE_PROJECT_ID` = your project ID. Optional: `ALLOWED_EMAILS` = a comma-separated list of Google accounts allowed to use the AI features (everyone else can still sign in and sync, but can't spend credits).
8. Redeploy.

### Firestore rules

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Each person can only read and write their own data.
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
      match /{document=**} {
        allow read, write: if request.auth != null && request.auth.uid == uid;
      }
    }
  }
}
```

Signing out removes the synced data from that device (it stays in your account). Offline photos waiting to be identified stay on the device they were taken on.
