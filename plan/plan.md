# SlowDrop: Brand, Hover and "How it works" Update

This update changes the existing Slowdrop app. It adds the new logo and wordmark, calmer hover behaviour, bigger home coins in a wide arc, and a "How it works" section with a tutorial button.
Existing screens and flows stay the same. Only the items below change, in this order: 1 to 5.

## Who it's for
- New visitors who need to understand the app quickly (the How it works steps and the tutorial).
- Organizers and recipients who already use the app (the brand and hover polish).

## Core features and experience
1. **Logo and name in the header**
   - The uploaded SlowDrop drop symbol sits before the name, about 32px tall. It also becomes the browser tab icon.
   - The name is live text, "SlowDrop", in a geometric sans at medium weight. It is light in dark mode (#EEF3FF) and navy in light mode (#0B1533).
   - The "o" in "Drop" is replaced by the Cardano-style dot mark in accent blue (#2F62FF dark, #0033AD light), at letter height. This matches your wordmark image.
2. **Hover behaviour (whole site)**
   - Cards and panels zoom gently to 1.02 over 1s, ease-in-out, with the glow brightening gradually. They return at the same speed, and nothing snaps.
   - Buttons and clickable items react in 200ms:
     - hover: lift 2px, scale 1.02 and a brighter glow
     - main buttons: a lighter blue and one light sweep
     - outline buttons: a blue border and faint blue fill
     - tabs: a soft blue pill
     - pressed: shrink to 0.98
     - keyboard focus: a 2px blue outline
     - disabled: half faded, with no hover
   - A button inside a card reacts on its own, and the card doesn't jump.
   - Hover effects only apply on devices with a mouse.
3. **Home coins**
   - 6 coins sit in a wide arc, 3 on each side of the Cardano logo. Each is 84 to 108px, bigger than now.
   - The glowing curved streams, the flowing dots and the slow drift (about 50px toward the logo and back, 9 to 14s, different timing per coin) all stay.
   - Coins and streams never cover the headline, tagline or wallet buttons. Smaller screens show fewer, smaller coins.
   - Your 6 coin images are not uploaded yet. The new layout is built now with the current coin artwork, and each coin switches to your image as soon as you upload them.
4. **How it works + Tutorial** (on Home, below the wallet buttons)
   - The section has the eyebrow "How it works", the heading "Four simple steps" and a toggle: "Creating a Payment" (default) / "Receiving a Payment".
   - The toggle has a sliding highlight and works by keyboard.
   - Four glass step cards sit in a row: 2×2 on tablet, 1 column on phone. Each card has a numbered circle, a title and one sentence, with your exact texts.
   - Switching the toggle rewrites the card text: the old text fades and slides out (200ms), and the new text slides in card by card (70ms apart). The numbers and card heights stay put.
   - A new "How it works" header tab comes after Manage. From any page it goes to Home and smooth-scrolls to the section. It is highlighted while the section is on screen.
   - A floating "Tutorial" pill with a play icon sits bottom-right, in blue with a soft glow.
     - It opens your YouTube link in a new tab. You paste the link into a single clearly commented setting.
     - While that setting is empty, the button scrolls to How it works instead.
     - The button shows on every page, but hides while the section is already on screen.
5. **Profile menu + Account settings**: this already exists and matches your description. The dropdown has Disconnect wallet, Log out and Account settings, and closes on an outside click or Escape. The settings page has the sidebar layout, Profile, Connected accounts, Preferences and the bottom buttons. It is only checked and kept consistent with the new hover and brand styles.

## User flow
1. A visitor lands on Home and sees the logo, the coins and the wallet buttons. Below that is How it works, where the toggle switches between the organizer and recipient steps.
2. The "How it works" tab or the Tutorial button takes anyone there (or to the video, once the link is set) from any page.
3. Everything else (create, receive, manage, settings) works as before.

## UI/UX feel
- Same cobalt glass look, now with the SlowDrop brand. Hover is calmer: cards drift gently and buttons feel quick.
- Works in light and dark mode.
- With reduced motion on (system setting or in-app toggle), these are switched off: drifting, coin movement, logo pulse, lift, zoom and sliding text. Simple fades stay.

## Implementation phases
- **Phase 1 (now):** items 1 to 5 above, with no new libraries, and one final build check.
- **Phase 2:** swap in your 6 coin images once uploaded, and set the tutorial YouTube link.
- **Phase 3:** a step-by-step guided tour inside the app, and short captions or a translated version of the How it works section.

## Assumptions
- **Wordmark font:** Space Grotesk at medium weight, which the app already uses. Outfit is the alternative if you prefer it.
- **Header symbol:** your uploaded drop symbol is used as-is, with a transparent background.
- **Coins until your images arrive:** the existing coin artwork, at the new sizes and positions.
- **Phone layout:** 2 coins (one per side) on phones and 4 on tablets, all kept clear of the text.
- **Hover speed:** the card zoom goes from 1.05 to 1.02, and the 2s-in / 1s-out timing becomes 1s both ways, as you asked.
- **Tutorial button:** hidden only while the How it works section is visible on Home.
- **Process:** no screenshots or test runs are taken. Only one final build check is done.
