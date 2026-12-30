# Roomcraft

Trace your room into a floor plan, then let the app design it: furniture, framed art, floating shelves, plants, lamps and rugs, laid out by interior-design rules and shown as a floor plan and a 3D view.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # design-engine tests
npm run build    # static site in dist/
```

## Publish on GitHub Pages

The workflow in `.github/workflows/pages.yml` runs the tests, builds the site and deploys it whenever you push. Turn it on once:

1. In the repo on GitHub, open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions** (recommended: serves the bundled build). "Deploy from a branch" also works: the import map in `index.html` points three.js at the copy in `vendor/`.
3. Push a commit, or run the workflow from the **Actions** tab.

The site goes live at `https://<your-username>.github.io/room-design/`.

### Custom domain: roomcraft.chakera.uk (DNS on Cloudflare)

The `CNAME` files (`public/CNAME` for the built site, `CNAME` at the root for branch deploys) tell GitHub Pages to serve the site at **roomcraft.chakera.uk**. To finish the setup:

1. **Cloudflare:** open chakera.uk → **DNS → Records → Add record**:
   - Type `CNAME`, Name `roomcraft`, Target `naeemchakera.github.io`
   - Proxy status **DNS only** (grey cloud) for now, so GitHub can check the domain and issue its HTTPS certificate.
2. **GitHub:** in the repo, open **Settings → Pages → Custom domain**, enter `roomcraft.chakera.uk` and save. When the DNS check passes, tick **Enforce HTTPS** (the certificate can take up to an hour or so).
3. **Optional, afterwards:** turn the Cloudflare proxy on (orange cloud) for caching. If you do, set **SSL/TLS → Overview** to **Full** so the two HTTPS hops don't loop.

DNS changes usually show up within minutes on Cloudflare.

## How it works

1. **Trace the room.** Tap the corners on the grid. Lines snap to right angles and the first corner closes the shape. Then drag corners, drag the dot on a wall to push the whole wall, double-tap a wall to add a corner, or type exact lengths (`12' 6"`, `3.8 m`, `420cm`). You can also trace over a photo of a floor plan or a sketch, then use **Set scale** on one wall you know.
2. **Doors and windows.** Pick Door, Open doorway or Window and tap a wall. You can set the width, distance from the corner, sill height and hinge side.
3. **Design.** Pick a room type (living, bedroom, office, dining) and a style. Three of the styles come from Pinterest Predicts 2026: Afrohemian, Neo Deco and Throwback 60s. The engine runs about 70 randomized layouts and keeps the best distinct ones.

If a room includes your own furniture (like the preset of Naeem's bedroom), **Keep my furniture** leaves every piece where you planned it and only suggests things to add around it.

### Arrange it yourself

In the Design step, click any piece on the floor plan to select it:
- Drag it to move it. It snaps flat against walls and into corners; hold Shift to stop the snapping.
- Drag the round handle to rotate (15° steps; hold Shift to rotate freely), or use ⟲ / ⟳ / ↻ 90°.
- Type a new width and depth, duplicate it, or delete it. Lamps, laptops and tucked-in chairs move with the piece they sit on.
- A piece that overlaps something or sits outside the room turns red and says why.
- Frames, shelves and mirrors slide along their wall, and a whole gallery moves as a group.
- Keys: arrow keys to nudge (Shift for bigger steps), R to rotate, Del to delete, Ctrl/Cmd+D to duplicate, Ctrl/Cmd+Z to undo, Ctrl/Cmd+Shift+Z to redo, Esc to deselect.

**Style options:** a selected piece also gets a Style row:
- **Art:** seven subjects (abstract, sun & arches, botanical, landscape, line drawing, geometric, black-and-white photo), the art colour, the frame finish and a white mat.
- **Rugs:** eight patterns (solid, striped, bordered, diagonal, Moroccan trellis, Persian medallion, checkerboard, round), with a main and an accent colour.
- **Mirrors:** round, arched, rectangle, oval or sunburst, plus the frame finish.
- **Plants:** rubber plant, monstera, snake plant, palm, olive tree or fiddle-leaf fig.
- **Floor lamps:** drum, globe, cone or tripod.
- **Sofas, armchairs, beds, benches and chairs:** a fabric colour.

"Apply to all" copies the look to every piece of that kind. The shopping links search for exactly what you picked (for example "persian medallion rug" or "botanical framed print").

**Add furniture & decor** drops common pieces, wall decor or a custom-size piece into the room. Pieces you add count as yours (left off the shopping list) unless you untick "I own this". After every edit the walkway, lighting and feng shui scores update, and your edits are saved in the browser.

### Feng shui, shopping and frames

- **Feng shui mode** (`src/fengshui.js`) puts the bed and desk in the command position (you can see the door, but you aren't in line with it). It also avoids feet pointing at the door, keeps mirrors from facing the bed, warns about sharp corners near the bed, and adds a bench at the foot of the bed when that helps. You get a feng shui report with fixes, plus a bagua map drawn on the plan and aligned with the main door. It's a traditional practice, not science, and the app says so.
- **What to buy** (`src/shopping.js`): every new item gets a search built from its size and style, for Amazon, IKEA, Etsy, Facebook Marketplace, OfferUp and eBay. Each item shows rough new and secondhand prices, a label for whether it's better bought secondhand or new, and an "I already have this" checkbox. There's also a budget total, a printable flea-market list and thrift tips.
- **Frame walls** (`src/gallery.js`) follow common gallery-wall guidance: 1–3 anchor pieces plus smaller ones, 2–3" gaps, about 60–75% of the width of the furniture below, 8–10" above that furniture, 2–3 repeated finishes, and mostly empty wall. Bedroom groups favour relaxed clusters, picture ledges and a frame paired with a shelf. **Re-plan my frames** takes your own frame collection and spreads it across your walls, with one large piece per wall and one shelf or mirror mixed in. Pieces that don't fit are listed to rotate in later.

### The design engine (`src/designer.js`)

- Each piece of furniture gets candidate spots, mostly with its back against a wall. A spot is rejected if it's outside the room, overlaps something, sits in a door swing, blocks another piece's clearance (wardrobe doors, dresser drawers) or would hit an open door leaf.
- The remaining spots are scored with design rules:
  - TV viewing distance of about 2.8 m.
  - Bed in the "command position": you can see the door from bed, and the headboard isn't under a window.
  - Desk gets side daylight and the door isn't directly behind you.
  - Plants go near windows, lamps go in the darkest corners.
  - Tall storage stays off windows.
  - Frames are hung as a group over the sofa, bed or dresser.
  - Shelves never go above walkways.
- Each finished layout is checked by a **walkway flood fill** from the doors. Every sofa, bed side, wardrobe and chair has to be reachable along a 56 cm path. The score also counts open floor and a light-coverage estimate.

## Files

| File | What it does |
| --- | --- |
| `src/main.js` | UI, tracing editor, steps |
| `src/geometry.js` | Polygons, oriented boxes, collision tests, ray casts |
| `src/catalog.js` | Furniture sizes, styles, inspiration notes |
| `src/designer.js` | Layout engine and scoring |
| `src/render2d.js` | Top-down plan drawing |
| `src/view3d.js` | three.js dollhouse view (walls nearest the camera are cut away automatically) |
| `src/presets.js` | Sample rooms, including Naeem's bedroom from the hand-span measurements |

## Ideas for later

- Scan the room with the phone: iOS RoomPlan (LiDAR) or ARCore depth, exported to this outline format.
- Drag furniture around by hand in the design step.
- Product links for each item.
