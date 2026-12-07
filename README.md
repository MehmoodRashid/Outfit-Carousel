# Outfit Carousel — "Try the Look."

An interactive streetwear lookbook. Six full-body looks stand on a turning 3D ring. You can drag or swipe between them, open a look to see numbered product pins, pick sizes, and save pieces (or the whole look) to a styling bag.

**Live demo:** https://outfit-carousel-orpin.vercel.app

Built with **React** (Vite) on the front end and **Node.js** on the back end, deployed on **Vercel**. A dependency-free single-file version is included too.

---

## Features

- **3D runway ring.** On desktop, models stand in depth on a rotating ring with spring physics, perspective scaling and depth blur. On phones they form a diagonal line that walks forward.
- **Autoplay.** The carousel advances every 5 seconds, with a 01–06 progress bar, arrows and a pause button. It holds while you hover over the product panel and stops once you start shopping.
- **Drag, swipe, trackpad and keyboard.** Flinging carries momentum on desktop. On phones one swipe moves one look. Arrow keys work when the stage has focus.
- **Custom cursor.** On desktop the pointer becomes a "Drag" / "View" ring.
- **"View look" popup.** The model grows from her place on the runway into a full view, with numbered pins that highlight the matching product.
- **"In this look" panel.** Every piece has a thumbnail, price and size picker. On phones the picker opens as a bottom sheet.
- **"Complete the look" bundle.** Shows the bundle price (10% off, display only). "Add full look to bag" asks for any sizes you haven't chosen; it never guesses one.
- **Styling bag.** Lists the saved pieces with a subtotal, and you can download the shortlist as a `.txt` file. No payment or order is collected.
- **More pages.** `/shop` lists all 8 pieces with size pickers, `/collections` shows the six looks (each opens on the runway at `/?look=N`), plus `/blog`, `/about` and a `/contact` form.
- **Accessible.** Looks are announced to screen readers, the controls are labelled, focus is visible, and reduced-motion settings are respected.

## Tech stack

| Layer | Tools |
|---|---|
| Front end | React 19, Vite 7, plain CSS (no UI library) |
| Animation | A small custom engine (`ring.js`): springs, `requestAnimationFrame`, direct DOM writes outside React for smooth 60 fps |
| Back end | Node.js built-in `http` module, with no framework and no runtime dependencies |
| Hosting | Vercel: static build plus one serverless function for `/api` |
| Tests | Node's built-in test runner (`node --test`) |

## Project structure

```
Outfit-Carousel/
├── index.html                 # Standalone version: plain HTML/CSS/JS in one file
└── runway-app/                # React + Node app (what is deployed)
    ├── client/
    │   ├── index.html
    │   ├── public/fonts/      # Inter 600 (header nav)
    │   └── src/
    │       ├── App.jsx        # Header, catalog loading
    │       ├── Runway.jsx     # Stage, controls, "View look" popup
    │       ├── Panel.jsx      # Product rows, size pickers, bundle, phone sheet
    │       ├── ring.js        # Animation engine (ring, line, drag, cursor)
    │       ├── bag.jsx        # Bag state, dialog, toast
    │       ├── icons.jsx
    │       └── runway.css
    ├── server/
    │   ├── catalog.js         # Looks, products, sizes, variant IDs
    │   ├── bag.js             # Bag rules and validation
    │   ├── api.js             # /api request handler (shared by local + Vercel)
    │   ├── index.js           # Local server (Vite middleware in dev)
    │   └── bag.test.js
    ├── api/index.js           # Vercel function entry
    ├── vercel.json
    └── package.json
```

## Getting started

You need [Node.js](https://nodejs.org/) 20.19 or newer.

```bash
git clone https://github.com/MehmoodRashid/Outfit-Carousel.git
cd Outfit-Carousel/runway-app
npm install
npm run dev
```

Then open http://localhost:8787. In development one process serves both the API and the React app, with hot reload.

### Scripts (run inside `runway-app/`)

| Command | What it does |
|---|---|
| `npm run dev` | Start the local server with hot reload on port 8787 |
| `npm test` | Run the back-end tests |
| `npm run build` | Build the React app into `client/dist` |
| `npm start` | Serve the production build locally |

Set the `PORT` environment variable to use a different port.

### Standalone version

Open `index.html` in any browser. It needs no install or build and doesn't use the API; that version keeps the bag in `localStorage`.

## API

All endpoints return JSON unless noted otherwise.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/catalog` | Looks, pins and products with sizes and variant IDs |
| `GET` | `/api/bag` | Current bag: entries, item count and subtotal |
| `POST` | `/api/bag` | Add pieces. Body: `{ "items": [{ "id": <variantId>, "quantity": 1 }] }` |
| `DELETE` | `/api/bag/:variantId` | Remove a piece |
| `GET` | `/api/bag/export` | Download the shortlist as plain text |
| `POST` | `/api/contact` | Contact form. Body: `{ name, email, topic, message }`. Validated, then emailed via [Resend](https://resend.com) when configured (see below) |

**How the bag is stored:** the bag lives in an HttpOnly cookie in the shopper's own browser, which lets the back end run on stateless serverless functions. The server re-checks the cookie on every request: unknown variants, bad quantities (allowed range 1–20) and anything past 50 entries are dropped. Invalid requests get `400` with a readable error message.

## Deployment

The app is deployed on Vercel from this repository:

- **Root directory:** `runway-app`
- **Build:** `npm run build`, output `client/dist`
- **API:** `api/index.js`; `vercel.json` rewrites every `/api/*` request to it, and every other path to `index.html` so page URLs load directly

Every push to `main` deploys to production automatically.

### Contact form email

Set these environment variables (Vercel → Project → Settings → Environment Variables, or your shell locally):

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | API key from your Resend account |
| `CONTACT_TO` | Where messages go (comma-separate several) |
| `CONTACT_FROM` | Optional. A sender on a domain you verified in Resend. Without it, Resend's test sender is used, which only delivers to your Resend account's own email |

Without the key the form still works, but messages are not emailed.

## Notes

This is a non-commercial demo that recreates a Shopify "runway" section. No orders or payments are taken. Product links point to the original demo store. Nike names, logos and product images belong to their owners.
