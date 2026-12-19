# Interface design

The redesign changes pages, shared interface components and styles only. APIs, data, pricing, conversation logic, storage and shared types are unchanged.

## Where things are

| File | Role |
|---|---|
| `web/app/globals.css` | Design tokens (colours, font, shadows, motion), paper, frosted panel, home orbit. Screens use the names, never raw colours |
| `web/lib/ui/kit.tsx` | Page title, buttons, fields, badges, notices, loading / empty / error states, ruled facts, timeline |
| `web/lib/ui/Nav.tsx` | Quiet header, and a floating dock with only the screens this person can open |
| `web/lib/roles.ts` | Who can open what: one table for the dock, the pages and the server |
| `web/app/connexion/` | Sign-in, one click per role |
| `web/lib/ui/Sphere.tsx` | The glass spheres and the light they throw on the paper |
| `web/lib/ui/Orbit.tsx` | Home page: four spheres around the product name, one per role. Choosing one signs in |
| `web/lib/ui/VoiceOrb.tsx` | State of the spoken report |
| `web/public/spheres/` | One transparent WebP per sphere and per shadow, 25 to 68 KB each |

## Rules

- Warm paper, graphite text and main buttons, sage for what is active or selected. Deep sage is kept for the technician's one answer: take the call, confirm.
- Amber and red always carry a status, with an icon and a word, never colour alone. Text on a soft surface uses the darker `-ink` shade, to meet WCAG AA contrast.
- Frosted glass is for the featured panels only. Lists use thin rules, not a card per line.
- One sphere per screen, always the picture, never an imitation in CSS. It is decorative: the link or title beside it carries the name.
- The home orbit stops under a pointer, a finger or keyboard focus, and has a pause button. Phones, short windows and reduced motion get a still layout.
- The page keeps room under its content, so the dock never hides a control.
- The words and the icon say what the call is doing. Waves appear only after the browser reports that the microphone has started (`onstart`), or while a phone is ringing.
- Screens display amounts and counts from the API. They may round for display, with the exact amount shown beside the decision. They never calculate an amount.
- A failed request shows the error and a retry button, never substitute data.
- Motion marks a change of state and is switched off when the device asks for reduced motion.

## Credits

These 21st.dev components were used as **design references only**. Their source was not copied: the registry requires an account, and some entries have no licence. Everything in this repository is our own implementation.

| Reference | Author | Used for |
|---|---|---|
| Glass portfolio (glass-portfolio-v1) | 21st.dev | Circular composition, floating navigation |
| Data Grid Table | sean0205 | Interventions table |
| Timeline | robertlib | Evidence and history |
| Voice Orb, AI Voice Input | aadixc0de, kokonutd | Voice states |
| Card Frame Table (v-table-3) | cnippet-dev | Document queue |
| Stats cards with links | ephraimduncan | Lundi figures |
| Fernly project dashboard | codeandchill | Spacing and hierarchy |

The spheres, their shadows and the paper come from images made for this project.

Packages added: Tailwind CSS (MIT), Lucide icons (ISC), Geist font through Fontsource (OFL-1.1).
