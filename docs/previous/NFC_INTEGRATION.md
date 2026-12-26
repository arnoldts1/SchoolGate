# NFC / RFID integration

## What the hardware actually is

Gate Mode reads a card through a **keyboard-wedge RFID reader**: a USB device that enumerates as a
keyboard and types the card UID followed by a terminator key. There is no driver, no SDK, no serial
port and no network protocol in this project.

```
RFID card  →  reader (USB HID keyboard)  →  focused input field in Gate Mode  →  app
```

Supported readers are therefore "any reader configured for keyboard emulation", for example
ACR122U in keyboard mode, or common 125 kHz / 13.56 MHz USB readers sold as "keyboard output". The
card technology matters only in that the reader must output a stable UID string.

## UID handling

1. The reader types the UID into the scan field (`src/pages/GateMode.jsx`).
2. The input is submitted on the configured terminator, or automatically once the configured minimum
   length is reached.
3. `normalizeUid()` in `src/lib/domain.js` upper-cases the value and strips every non-alphanumeric
   character, so `04:a2:2b:1c` and `04A22B1C` are the same card.
4. The normalised UID is matched against `RfidCard.uid`. The raw string is kept in `RfidCard.raw_uid`
   for diagnostics.

Consequence: cards must be registered with the same UID your reader emits. Register a card by
scanning it on the Cards screen rather than typing the number by hand.

## Configuration

Settings → Scanner (stored on `AppSetting`):

| Setting | Default | Meaning |
| --- | --- | --- |
| `scanner_terminator` | `enter` | key the reader sends after the UID: `enter`, `tab` or `none` |
| `scanner_min_length` | `4` | minimum UID length before the field auto-submits (`none` terminator relies on this) |
| `scanner_sound` | `true` | beep on a successful read |

Checkpoints (Gate settings) define where the terminal stands and whether it handles exits, entries
or both.

## Gate terminal checklist

1. Open `/gate` on the terminal, sign in, and leave the tab focused.
2. Scan a test card: the result screen shows the student, the decision and the reason.
3. Confirm the scan appears in Movement logs.
4. Deny a scan on purpose (student with no permission) and confirm a Security alert appears.
5. Test that the reader's terminator matches the setting: if scans arrive as two characters, the
   terminator is wrong; if nothing submits, choose `none` and rely on `scanner_min_length`.

## What cannot be included in this archive

- The physical reader and cards.
- Any vendor driver, if your reader is *not* in keyboard mode (this project expects keyboard mode).
- MIFARE sector keys or card-personalisation data. The app only needs the public UID.

## If you need a different reader type

For a reader that exposes a serial or network API, add a small bridge that types the UID into the
scan field (keyboard emulation) or POST it to a backend function that performs the same
`normalizeUid` + evaluation steps as `src/lib/gateEngine.js`. Do not duplicate the decision logic in
the bridge; call the engine.
