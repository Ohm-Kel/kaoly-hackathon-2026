# Interface design

The redesign changes pages, shared interface components and styles only. APIs, data, pricing, conversation logic, storage and shared types are unchanged.

## Where things are

| File | Role |
|---|---|
| `web/app/globals.css` | Design tokens (colours, font, shadows, motion). Screens use the names, never raw colours |
| `web/lib/ui/kit.tsx` | Buttons, fields, badges, notices, loading / empty / error states, sections, timeline |
| `web/lib/ui/Nav.tsx` | Navigation: folding side rail (desktop), top links (tablet), one menu button (phone) |
| `web/lib/ui/VoiceOrb.tsx` | State of the spoken report |

## Rules

- Status always has a word, never colour alone.
- Teal `#0D9488` is for marks and icons. White text sits on the darker `#0F766E`, because white on `#0D9488` is below the WCAG AA contrast ratio. Text on soft orange, red and green backgrounds uses a darker shade for the same reason.
- The listening animation appears only after the browser reports that the microphone has started (`onstart`).
- Screens display amounts and counts from the API. They never calculate an amount.
- A failed request shows the error and a retry button, never substitute data.
- Motion marks a change of state and is switched off when the device asks for reduced motion.

## Credits

These 21st.dev components were used as **design references only**. Their source was not copied: the registry requires an account, and some entries have no licence. Everything in this repository is our own implementation.

| Reference | Author | Used for |
|---|---|---|
| Rail Panel Sidebar | dhxwhy | Side navigation that folds to icons |
| Data Grid Table | sean0205 | Interventions table |
| Timeline | robertlib | Evidence and history |
| Voice Orb, AI Voice Input | aadixc0de, kokonutd | Voice states |
| Card Frame Table (v-table-3) | cnippet-dev | Document queue |
| Stats cards with links | ephraimduncan | Lundi figures |
| Fernly project dashboard | codeandchill | Spacing and hierarchy |

Packages added: Tailwind CSS (MIT), Lucide icons (ISC), Geist font through Fontsource (OFL-1.1).
